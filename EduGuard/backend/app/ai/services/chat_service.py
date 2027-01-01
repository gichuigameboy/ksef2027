"""
Dawamu AI — Conversational Chat Service.

Implements the Dawamu AI Response Behaviour Specification:
- Multi-turn conversational context
- Natural, concise, helpful responses without rigid forced templates
- Honest Live Web grounding with source citations (never pretending to search)
- Strict restrictions against executing OS commands, altering settings, or modifying files
- Transparent local fallback when no external Gemini API key is configured
"""

import ast
import math
import operator
import re
import time
import logging
from typing import List, Dict, Any, Optional, Tuple

from app.ai.client import gemini_client
from app.ai.config import ai_config
from app.ai.prompts.chat import DawamuChatPromptBuilder
from app.ai.schemas import ChatRequest, ChatResponse, ChatSource
from app.ai.services.rate_limiter import ai_rate_limiter
from app.ai.services.usage_service import ai_usage_service
from app.ai.services.web_search_service import web_search_service, needs_live_web

logger = logging.getLogger(__name__)

# Section 6 Restrictions: OS control, system commands, and user file modification
_OS_CONTROL_PATTERNS = [
    r"\b(run|execute)\s+(a\s+)?(command|shell|terminal|cmd|powershell|bash|script)\b",
    r"\b(shut\s*down|restart|reboot|log\s*out|lock\s+the\s+screen|format\s+(my\s+)?drive)\b",
    r"\b(change|switch|turn\s+(on|off)|enable|disable|set|modify)\s+(my\s+)?(os\s+settings|system\s+settings|theme|wallpaper|dark\s+mode|light\s+mode|wi-?fi|volume|brightness|curfew|restrictions|password)\b",
    r"\b(delete|remove|erase|rename|edit|modify|overwrite|create)\s+(my\s+|the\s+)?(file|files|folder|folders|document|documents|homework|notes\s+file)\b",
]

_SAFE_BIN_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Pow: operator.pow,
    ast.Mod: operator.mod,
}
_SAFE_UNARY_OPS = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
}


def _detect_restricted_action(message: str) -> Optional[str]:
    text = (message or "").strip().lower()
    for pat in _OS_CONTROL_PATTERNS:
        if re.search(pat, text):
            if re.search(r"\b(command|shell|terminal|cmd|powershell|bash|script|shut\s*down|restart|reboot)\b", text):
                return (
                    "I can't execute system commands or control DawamuOS directly — I'm here to answer questions, explain concepts, and help you think through problems.\n\n"
                    "If you'd like, tell me what you're trying to accomplish and I can guide you step by step."
                )
            if re.search(r"theme|wallpaper|dark\s+mode|light\s+mode|settings|wi-?fi|volume|brightness|curfew", text):
                return (
                    "I can't change DawamuOS settings directly because I'm a conversational assistant, not a system controller.\n\n"
                    "You can adjust appearance, themes, and system preferences yourself in **Settings** (from the dock or Quick Settings)."
                )
            if re.search(r"file|files|folder|document|homework", text):
                return (
                    "I can't create, edit, or delete your files directly.\n\n"
                    "You can manage your files in **This PC** or edit documents in **Word**, and I'm happy to help draft or review the content here in chat."
                )
            return (
                "I can't execute system commands or control DawamuOS directly — I'm here to answer questions, explain concepts, and help you think through problems.\n\n"
                "If you'd like, tell me what you're trying to accomplish and I can guide you step by step."
            )
    return None


def _safe_eval_math_node(node):
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return float(node.value)
    if isinstance(node, ast.BinOp) and type(node.op) in _SAFE_BIN_OPS:
        left = _safe_eval_math_node(node.left)
        right = _safe_eval_math_node(node.right)
        if isinstance(node.op, ast.Pow) and abs(right) > 100:
            raise ValueError("Exponent too large")
        return _SAFE_BIN_OPS[type(node.op)](left, right)
    if isinstance(node, ast.UnaryOp) and type(node.op) in _SAFE_UNARY_OPS:
        return _SAFE_UNARY_OPS[type(node.op)](_safe_eval_math_node(node.operand))
    raise ValueError("Unsupported expression")


def _format_num(val: float) -> str:
    if abs(val - round(val)) < 1e-9:
        return str(int(round(val)))
    return f"{val:.4f}".rstrip("0").rstrip(".")


def _try_solve_math(message: str) -> Optional[str]:
    """Handles direct quadratic equations and clean arithmetic expressions accurately."""
    text = (message or "").strip()

    # 1. Quadratic equation: ax^2 + bx + c = 0 (supports Unicode ² or ^2)
    norm = text.replace("²", "^2").replace("−", "-").replace("–", "-")
    quad_match = re.search(
        r"([+-]?\s*\d*\.?\d*)\s*x\^2\s*([+-]\s*\d*\.?\d*)\s*x\s*([+-]\s*\d+\.?\d*)\s*=\s*([+-]?\s*\d+\.?\d*)",
        norm,
        flags=re.IGNORECASE,
    )
    if quad_match:
        def parse_coeff(raw: str, default_one: bool = True) -> float:
            s = re.sub(r"\s+", "", raw)
            if s in ("", "+"):
                return 1.0 if default_one else 0.0
            if s == "-":
                return -1.0 if default_one else 0.0
            return float(s)

        a = parse_coeff(quad_match.group(1), True)
        b = parse_coeff(quad_match.group(2), True)
        c_lhs = parse_coeff(quad_match.group(3), False)
        rhs = parse_coeff(quad_match.group(4), False)
        c = c_lhs - rhs
        if abs(a) > 1e-9:
            disc = b * b - 4 * a * c
            a_s, b_s, c_s = _format_num(a), _format_num(b), _format_num(c)
            if disc < 0:
                real_p = _format_num(-b / (2 * a))
                imag_p = _format_num(math.sqrt(-disc) / (2 * a))
                return (
                    f"This quadratic equation has no real solutions (its discriminant is `{_format_num(disc)} < 0`).\n\n"
                    f"### Complex solutions\n"
                    f"- `x = {real_p} + {imag_p}i`\n"
                    f"- `x = {real_p} - {imag_p}i`"
                )
            sqrt_d = math.sqrt(disc)
            x1 = (-b + sqrt_d) / (2 * a)
            x2 = (-b - sqrt_d) / (2 * a)
            x1_s, x2_s = _format_num(x1), _format_num(x2)

            if abs(disc) < 1e-9:
                return (
                    f"The equation has one repeated root: **`x = {x1_s}`**.\n\n"
                    f"### Steps\n"
                    f"1. Identify coefficients: `a = {a_s}`, `b = {b_s}`, `c = {c_s}`.\n"
                    f"2. Compute the discriminant: `Δ = b² - 4ac = {_format_num(disc)}`.\n"
                    f"3. Since `Δ = 0`, `x = -b / (2a) = {x1_s}`."
                )

            # Check clean integer factorisation when a == 1
            factor_note = ""
            if abs(a - 1.0) < 1e-9 and abs(x1 - round(x1)) < 1e-9 and abs(x2 - round(x2)) < 1e-9:
                r1, r2 = int(round(x1)), int(round(x2))
                f1 = f"(x - {r1})" if r1 >= 0 else f"(x + {-r1})"
                f2 = f"(x - {r2})" if r2 >= 0 else f"(x + {-r2})"
                factor_note = (
                    f"### Method 1: Factorisation\n"
                    f"1. Find two numbers that multiply to `{c_s}` and add to `{b_s}`: `{ -r1 }` and `{ -r2 }`.\n"
                    f"2. Rewrite the equation as `{f1}{f2} = 0`.\n"
                    f"3. Set each factor to zero: `x = {x1_s}` or `x = {x2_s}`.\n\n"
                )

            return (
                f"The solutions are **`x = {x1_s}`** and **`x = {x2_s}`**.\n\n"
                f"{factor_note}"
                f"### Using the quadratic formula\n"
                f"1. Coefficients: `a = {a_s}`, `b = {b_s}`, `c = {c_s}`.\n"
                f"2. Discriminant: `Δ = ({b_s})² - 4({a_s})({c_s}) = {_format_num(disc)}` (`√Δ = {_format_num(sqrt_d)}`).\n"
                f"3. Substitute into `x = (-b ± √Δ) / (2a)` to get `x = {x1_s}` and `x = {x2_s}`."
            )

    # 2. Pure arithmetic question (e.g. "what is 12 * 15 + 4?" or "25 / 5")
    arith_candidate = re.sub(r"^(what\s+is|calculate|compute|solve|evaluate)\s+", "", text, flags=re.IGNORECASE).strip(" ?=.")
    arith_candidate = arith_candidate.replace("×", "*").replace("÷", "/").replace("^", "**")
    if re.fullmatch(r"[\d\s+\-*/().]+", arith_candidate) and re.search(r"[+\-*/]", arith_candidate):
        try:
            tree = ast.parse(arith_candidate, mode="eval")
            value = _safe_eval_math_node(tree.body)
            return f"`{arith_candidate}` = **{_format_num(value)}**"
        except Exception:
            pass

    return None


def _extract_user_name_from_history(history: List[Dict[str, str]]) -> Optional[str]:
    for msg in reversed(history):
        if msg.get("role") != "user":
            continue
        m = re.search(r"\b(?:my name is|i am|i'm|call me)\s+([A-Za-z][A-Za-z'-]{1,24})\b", msg.get("content", ""), flags=re.IGNORECASE)
        if m:
            candidate = m.group(1)
            if candidate.lower() not in {"a", "an", "the", "good", "fine", "okay", "ok", "doing", "trying", "asking", "studying", "working", "here", "ready", "confused", "stuck"}:
                return candidate
    return None


class DawamuChatService:
    """Orchestrates conversational Dawamu AI chat requests."""

    async def chat(
        self,
        student_id: str,
        req: ChatRequest,
        student_name: Optional[str] = None,
    ) -> ChatResponse:
        start_time = time.time()
        message = req.message.strip()
        history_dicts = [{"role": m.role, "content": m.content} for m in req.history[-20:]]

        # 1. Enforce Section 6 Restrictions immediately
        restriction_reply = _detect_restricted_action(message)
        if restriction_reply:
            return ChatResponse(
                reply=restriction_reply,
                sources=[],
                used_live_web=False,
                model_used="policy_guard",
                is_fallback=False,
            )

        # 2. Rate limiting check
        model = ai_config.get_model_for_task("chat")
        allowed, reason = ai_rate_limiter.check_and_increment(student_id, req.session_id)
        if not allowed:
            ai_usage_service.log_request(student_id, "chat", model, 0, False, reason)
            return ChatResponse(
                reply=f"You've reached the current chat rate limit ({reason}). Please try again shortly.",
                sources=[],
                used_live_web=False,
                model_used="rate_limiter",
                is_fallback=True,
            )

        # 3. Live Web lookup when current/external information is needed
        web_results: List[Dict[str, Any]] = []
        web_attempted = False
        if req.use_web and needs_live_web(message):
            web_attempted = True
            web_results = await web_search_service.search(message, max_results=4)

        sources = [
            ChatSource(title=r["title"], url=r["url"], snippet=r.get("snippet"))
            for r in web_results
        ]

        # 4. Build system instruction following the Dawamu AI specification
        system_instruction = DawamuChatPromptBuilder.build_system_instruction(
            student_name=student_name,
            web_results=web_results,
            web_attempted=web_attempted,
        )

        # 5. Call Gemini multi-turn chat when configured or mocked
        if gemini_client.is_available:
            res = gemini_client.generate_chat(
                system_instruction=system_instruction,
                history=history_dicts,
                user_message=message,
                task_type="chat",
                model_override=model,
            )
            latency = int((time.time() - start_time) * 1000)
            if res["success"] and res["text"]:
                ai_usage_service.log_request(student_id, "chat", res["model_used"], latency, True)
                return ChatResponse(
                    reply=res["text"],
                    sources=sources,
                    used_live_web=len(sources) > 0,
                    model_used=res["model_used"],
                    is_fallback=False,
                )
            ai_usage_service.log_request(student_id, "chat", model, latency, False, res.get("error"))

        # 6. Specification-compliant honest local fallback (when GEMINI_API_KEY is not configured)
        latency = int((time.time() - start_time) * 1000)
        fallback_reply = self._build_honest_local_reply(
            message=message,
            history=history_dicts,
            student_name=student_name,
            sources=sources,
            web_attempted=web_attempted,
        )
        return ChatResponse(
            reply=fallback_reply,
            sources=sources,
            used_live_web=len(sources) > 0,
            model_used="local_assistant",
            is_fallback=True,
        )

    def _build_honest_local_reply(
        self,
        message: str,
        history: List[Dict[str, str]],
        student_name: Optional[str],
        sources: List[ChatSource],
        web_attempted: bool,
    ) -> str:
        low = message.strip().lower()
        first_name = (student_name or "").strip().split()[0] if student_name else ""
        remembered_name = _extract_user_name_from_history(history)

        # Direct greetings
        if re.fullmatch(r"(hi|hello|hey|yo|good\s+(morning|afternoon|evening)|greetings)[!.?\s]*", low):
            greeting_name = f", {remembered_name or first_name}" if (remembered_name or first_name) else ""
            return f"Hi{greeting_name}! How can I help you today?"

        # Casual check-ins / gratitude / farewells
        if re.fullmatch(r"(how are you|how's it going|how are you doing)[?.!\s]*", low):
            return "I'm doing well, thanks for asking. What are you working on today?"
        if re.fullmatch(r"(thanks|thank you|thx|cheers|appreciate it)[!.?\s]*", low):
            return "You're welcome! Let me know if you need anything else."
        if re.fullmatch(r"(bye|goodbye|see you|later)[!.?\s]*", low):
            return "See you later! Feel free to come back anytime."

        # Identity question
        if re.search(r"\b(who are you|what are you|what can you do|introduce yourself)\b", low):
            return (
                "I'm **Dawamu AI**, the built-in conversational assistant for DawamuOS.\n\n"
                "You can ask me to explain concepts, help work through homework or programming questions, "
                "summarise ideas, or look up current information when live web access is available. "
                "I work strictly as a chat assistant and don't change system settings or modify your files."
            )

        # Active conversation memory recall (e.g., "what is my name?" / "what did I just ask?")
        if re.search(r"\bwhat('s| is) my name\b", low):
            if remembered_name:
                return f"You mentioned earlier in this conversation that your name is **{remembered_name}**."
            if first_name:
                return f"Your signed-in profile name is **{first_name}**."
            return "You haven't shared your name in this conversation yet."

        if re.search(r"\b(what did i (just )?ask|repeat my last (question|message))\b", low):
            prev_user = [m["content"] for m in history if m.get("role") == "user"]
            if prev_user:
                return f"Your previous message was:\n\n> {prev_user[-1]}"
            return "This is the first message in our current conversation."

        # Direct math / quadratic / arithmetic questions
        math_reply = _try_solve_math(message)
        if math_reply:
            return math_reply

        # If verified Live Web sources were retrieved, synthesize concisely from them with links
        if sources:
            lines = [f"Here is what I found from live web sources:\n"]
            for s in sources:
                snippet = f" — {s.snippet}" if s.snippet else ""
                lines.append(f"- **[{s.title}]({s.url})**{snippet}")
            lines.append(
                "\n*Note: For deeper conversational synthesis across these sources, configure `GEMINI_API_KEY` in `EduGuard/backend/.env`.*"
            )
            return "\n".join(lines)

        # Follow-up acknowledgment without fabricating facts
        if web_attempted:
            return (
                "I tried checking live web sources for up-to-date information, but I couldn't reach external search results right now "
                "(the connection may be offline or restricted), and no external AI language model key is configured.\n\n"
                "You can open **Safe Browser** to check live sources directly, or configure `GEMINI_API_KEY` in `EduGuard/backend/.env` for full conversational answers."
            )

        # Honest limitation message when Gemini API key is not configured
        return (
            "I don't have a live language model API key configured on this server yet, so I can't generate a reliable free-form answer to that without guessing.\n\n"
            "**To enable full Dawamu AI conversations:**\n"
            "- Add your `GEMINI_API_KEY` to `EduGuard/backend/.env` and restart the backend server.\n\n"
            "Right now, I can still help with basic arithmetic, quadratic equations (for example, `x² - 5x + 6 = 0`), and live web lookups when connected to the internet."
        )


dawamu_chat_service = DawamuChatService()
