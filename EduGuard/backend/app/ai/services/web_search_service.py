"""
Dawamu AI — Live Web Search Service.

Retrieves verified, policy-filtered public web summaries and source links
when a conversation requires current or external information.
Never fabricates search results when offline or when no matches are found.
"""

import re
import logging
import urllib.parse
from typing import List, Dict, Any
import httpx

from app.routers.proxy import check_url_security

logger = logging.getLogger(__name__)

_LIVE_WEB_PATTERNS = [
    r"\b(latest|current|today|today's|now|recent|recently|this year|this week|right now|up[- ]to[- ]date)\b",
    r"\b(news|headline|headlines|weather|forecast|exchange rate|stock price|score|scores|standings)\b",
    r"\b(2025|2026|2027|2028)\b",
    r"\b(search the web|search online|look up|lookup|google|find online|from the web|on the internet)\b",
    r"\bwho is the (current|new)?\s*(president|prime minister|ceo|minister|governor|chancellor|king|queen|pope)\b",
]


def needs_live_web(message: str) -> bool:
    """Returns True when the user's message likely benefits from live web lookup."""
    text = (message or "").strip().lower()
    if len(text) < 4:
        return False
    return any(re.search(pat, text) for pat in _LIVE_WEB_PATTERNS)


def _clean_query(message: str) -> str:
    q = (message or "").strip()
    q = re.sub(
        r"^(please\s+)?(search(\s+the\s+web|\s+online)?(\s+for)?|look\s+up|find(\s+online)?|google)\s+",
        "",
        q,
        flags=re.IGNORECASE,
    )
    return q.strip(" ?.!\"'")[:200]


def _is_safe_url(url: str) -> bool:
    if not url or not url.startswith(("http://", "https://")):
        return False
    allowed, _ = check_url_security(url)
    return allowed


class LiveWebSearchService:
    """Safe, lightweight live web search backed by Wikipedia and DuckDuckGo APIs."""

    def __init__(self, timeout_seconds: float = 4.5):
        self.timeout_seconds = timeout_seconds
        self._headers = {
            "User-Agent": "DawamuOS-AI/1.0 (+https://dawamu.ac.ke; educational assistant)",
            "Accept": "application/json, text/plain, */*",
        }

    async def search(self, query: str, max_results: int = 4) -> List[Dict[str, Any]]:
        cleaned = _clean_query(query)
        if not cleaned:
            return []

        results: List[Dict[str, Any]] = []
        seen_urls = set()

        def add_item(title: str, url: str, snippet: str):
            if not title or not url or url in seen_urls:
                return
            if not _is_safe_url(url):
                return
            seen_urls.add(url)
            clean_snippet = re.sub(r"<[^>]+>", "", snippet or "").strip()
            clean_snippet = re.sub(r"\s+", " ", clean_snippet)[:320]
            results.append({
                "title": title.strip()[:120],
                "url": url.strip(),
                "snippet": clean_snippet,
            })

        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds, follow_redirects=True) as client:
                # 1. DuckDuckGo Instant Answer API (concise verified summaries + reliable links)
                try:
                    ddg_url = (
                        "https://api.duckduckgo.com/?"
                        + urllib.parse.urlencode({
                            "q": cleaned,
                            "format": "json",
                            "no_html": "1",
                            "skip_disambig": "1",
                        })
                    )
                    r = await client.get(ddg_url, headers=self._headers)
                    if r.status_code == 200:
                        data = r.json()
                        abstract = (data.get("AbstractText") or "").strip()
                        abstract_url = (data.get("AbstractURL") or "").strip()
                        heading = (data.get("Heading") or cleaned).strip()
                        if abstract and abstract_url:
                            add_item(heading, abstract_url, abstract)

                        for topic in (data.get("RelatedTopics") or [])[:4]:
                            if isinstance(topic, dict) and topic.get("FirstURL") and topic.get("Text"):
                                text_val = topic["Text"]
                                title_part = text_val.split(" - ")[0][:100]
                                add_item(title_part, topic["FirstURL"], text_val)
                except Exception as e:
                    logger.debug(f"DuckDuckGo instant search unavailable: {e}")

                # 2. Wikipedia OpenSearch + Search API (reliable encyclopedia source)
                if len(results) < max_results:
                    try:
                        wiki_url = (
                            "https://en.wikipedia.org/w/api.php?"
                            + urllib.parse.urlencode({
                                "action": "query",
                                "list": "search",
                                "srsearch": cleaned,
                                "srlimit": str(max_results),
                                "format": "json",
                                "utf8": "1",
                            })
                        )
                        r = await client.get(wiki_url, headers=self._headers)
                        if r.status_code == 200:
                            data = r.json()
                            hits = (data.get("query") or {}).get("search") or []
                            for hit in hits:
                                title = hit.get("title") or ""
                                snippet = hit.get("snippet") or ""
                                if title:
                                    page_url = "https://en.wikipedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_"))
                                    add_item(f"{title} — Wikipedia", page_url, snippet)
                                if len(results) >= max_results:
                                    break
                    except Exception as e:
                        logger.debug(f"Wikipedia search unavailable: {e}")
        except Exception as e:
            logger.debug(f"Live web search failed: {e}")

        return results[:max_results]


web_search_service = LiveWebSearchService()
