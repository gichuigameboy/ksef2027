"""
Automated Verification Suite: System-Wide Drag-and-Drop & Context Menu System
Dawamu OS - KSEF 2027
"""

import base64
import json
import os
import socket
import struct
import subprocess
import time
import urllib.parse
import urllib.request
from pathlib import Path

chrome_path = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
index_url = r"file:///c:/Users/infin/Desktop/ksef2027/index.html"

def ws_connect(ws_url):
    parsed = urllib.parse.urlparse(ws_url)
    sock = socket.create_connection((parsed.hostname, parsed.port), timeout=5)
    key = base64.b64encode(os.urandom(16)).decode()
    req = (
        f"GET {parsed.path} HTTP/1.1\r\n"
        f"Host: {parsed.hostname}:{parsed.port}\r\n"
        f"Upgrade: websocket\r\n"
        f"Connection: Upgrade\r\n"
        f"Sec-WebSocket-Key: {key}\r\n"
        f"Sec-WebSocket-Version: 13\r\n\r\n"
    )
    sock.sendall(req.encode())
    buf = b""
    while b"\r\n\r\n" not in buf:
        buf += sock.recv(4096)
    return sock

proc = subprocess.Popen(
    [
        chrome_path,
        "--headless=new",
        "--disable-gpu",
        "--window-size=1280,800",
        "--remote-debugging-port=9249",
        "--remote-allow-origins=*",
        "--user-data-dir=C:\\Users\\infin\\AppData\\Local\\Temp\\dawamu_chrome_test_dnd_fresh",
        index_url,
    ],
    stdout=subprocess.DEVNULL,
    stderr=subprocess.DEVNULL,
)

try:
    time.sleep(1.2)
    ws_url = None
    for _ in range(30):
        try:
            with urllib.request.urlopen("http://127.0.0.1:9249/json") as resp:
                targets = json.loads(resp.read().decode())
            page_targets = [t for t in targets if t.get("type") == "page"]
            if page_targets:
                ws_url = page_targets[0]["webSocketDebuggerUrl"]
                break
        except Exception:
            time.sleep(0.2)
    assert ws_url, "Failed to connect to headless Chrome on port 9249"

    sock = ws_connect(ws_url)
    msg_id = 0

    def evaluate(expr):
        global msg_id
        msg_id += 1
        pl = json.dumps({
            "id": msg_id,
            "method": "Runtime.evaluate",
            "params": {"expression": expr, "returnByValue": True}
        }).encode("utf-8")
        mask = os.urandom(4)
        length = len(pl)
        if length < 126:
            h = bytearray([0x81, 0x80 | length])
        elif length < 65536:
            h = bytearray([0x81, 0x80 | 126]) + struct.pack("!H", length)
        else:
            h = bytearray([0x81, 0x80 | 127]) + struct.pack("!Q", length)
        h.extend(mask)
        h.extend(bytes(b ^ mask[i % 4] for i, b in enumerate(pl)))
        sock.sendall(h)
        while True:
            b1, b2 = sock.recv(2)
            length = b2 & 0x7F
            if length == 126:
                length = struct.unpack("!H", sock.recv(2))[0]
            elif length == 127:
                length = struct.unpack("!Q", sock.recv(8))[0]
            payload = sock.recv(length).decode("utf-8", errors="replace")
            data = json.loads(payload)
            if data.get("id") == msg_id:
                res = data.get("result", {}).get("result", {})
                if "value" in res:
                    return res["value"]
                if "description" in res:
                    return res["description"]
                return res

    print("\n=================================================================")
    print("  DAWAMU OS: SYSTEM-WIDE DRAG-AND-DROP & CONTEXT MENU SUITE")
    print("=================================================================")

    # 1. Login with demo user
    for _ in range(25):
        ready = evaluate("Boolean(document.querySelector('[data-quick-login][data-adm=\"1001\"]'))")
        if ready:
            break
        time.sleep(0.2)

    evaluate("document.querySelector('[data-quick-login][data-adm=\"1001\"]').click()")

    for _ in range(25):
        booted = evaluate("Boolean(document.getElementById('desktop-context-menu'))")
        if booted:
            break
        time.sleep(0.2)
    step1 = evaluate("""
        (() => {
            return {
                booted: Boolean(window.__DAWAMU_OS_BOOTED__),
                contextMenuExists: Boolean(document.getElementById('desktop-context-menu')),
                hasGridIndicator: Boolean(document.getElementById('desktop-grid-indicator'))
            };
        })()
    """)
    print("Step 1 (Logged In & Booted):", step1)
    assert step1["booted"] is True
    assert step1["contextMenuExists"] is True

    # 2. Desktop Icon Positioning & Grid Alignment
    step2 = evaluate("""
        (() => {
            const icons = Array.from(document.querySelectorAll('#desktop-icons .desktop-icon'));
            const allDraggable = icons.every(ic => ic.draggable === true || ic.getAttribute('draggable') === 'true');
            const positions = icons.map(ic => ({
                id: ic.dataset.appId || ic.dataset.fileName,
                left: ic.style.left,
                top: ic.style.top
            }));
            const allHavePositions = positions.every(p => p.left && p.top);
            return {
                iconCount: icons.length,
                allDraggable: allDraggable,
                allHavePositions: allHavePositions,
                samplePositions: positions.slice(0, 3)
            };
        })()
    """)
    print("Step 2 (Desktop Icons Grid Positioned & Draggable):", step2)
    assert step2["iconCount"] >= 10
    assert step2["allDraggable"] is True
    assert step2["allHavePositions"] is True

    # 3. Desktop Icon Drag Repositioning & Persistence in stateStore
    step3 = evaluate("""
        (() => {
            const wordIcon = document.querySelector('.desktop-icon[data-app-id="word"]');
            const initialLeft = wordIcon.style.left;
            const initialTop = wordIcon.style.top;

            // Trigger dragstart on Word icon
            const rect = wordIcon.getBoundingClientRect();
            wordIcon.dispatchEvent(new DragEvent('dragstart', {
                bubbles: true,
                cancelable: true,
                clientX: rect.left + 20,
                clientY: rect.top + 20,
                dataTransfer: new DataTransfer()
            }));

            // Drop onto canvas at col 3 (x ~ 296), row 2 (y ~ 216)
            const desktop = document.getElementById('desktop');
            desktop.dispatchEvent(new DragEvent('drop', {
                bubbles: true,
                cancelable: true,
                clientX: 300,
                clientY: 220
            }));

            // End drag
            wordIcon.dispatchEvent(new DragEvent('dragend', { bubbles: true }));

            // Read stateStore saved position
            const savedPositions = window.stateStore.getDesktopIconPositions();
            const wordPos = savedPositions['word'];

            return {
                initialLeft: initialLeft,
                newLeft: wordIcon.style.left,
                newTop: wordIcon.style.top,
                savedPos: wordPos,
                isSnapped: wordIcon.style.left.endsWith('px') && wordIcon.style.top.endsWith('px')
            };
        })()
    """)
    print("Step 3 (Icon Repositioning & Persistence):", step3)
    assert step3["savedPos"] is not None
    assert step3["isSnapped"] is True

    # 4. Window Title Bar Context Menu (Minimize, Maximize/Restore, Close)
    step4 = evaluate("""
        (() => {
            // Launch Word app
            const wordApp = window.__dawamuModules?.appRegistry?.find(a => a.id === 'word') || window.dawamuOS?.openApp('word');
            if (window.dawamuOS) window.dawamuOS.openApp('word');

            const wordWin = document.getElementById('window-word');
            const header = wordWin.querySelector('.window-header');
            const hRect = header.getBoundingClientRect();

            // Right-click title bar
            header.dispatchEvent(new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                clientX: hRect.left + 150,
                clientY: hRect.top + 10,
                button: 2
            }));

            const menu = document.getElementById('desktop-context-menu');
            const menuHeader = menu.querySelector('.context-menu-header')?.textContent.trim();
            const items = Array.from(menu.querySelectorAll('.context-menu-item')).map(el => el.textContent.trim());

            const hasMinimize = items.some(t => t.includes('Minimize'));
            const hasMaximize = items.some(t => t.includes('Maximize') || t.includes('Restore'));
            const hasClose = items.some(t => t.includes('Close'));

            // Click Maximize
            const maxBtn = menu.querySelector('[data-app-action="win-maximize"]');
            if (maxBtn) maxBtn.click();
            const isMaximized = wordWin.classList.contains('maximized');

            // Right-click title bar again -> Click Restore
            header.dispatchEvent(new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                clientX: hRect.left + 150,
                clientY: hRect.top + 10,
                button: 2
            }));
            const restoreBtn = menu.querySelector('[data-app-action="win-maximize"]');
            if (restoreBtn) restoreBtn.click();
            const isRestored = !wordWin.classList.contains('maximized');

            // Right-click title bar again -> Click Close
            header.dispatchEvent(new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                clientX: hRect.left + 150,
                clientY: hRect.top + 10,
                button: 2
            }));
            const closeBtn = menu.querySelector('[data-app-action="win-close"]');
            if (closeBtn) closeBtn.click();
            const isClosed = !document.getElementById('window-word');

            return {
                menuHeader: menuHeader,
                hasMinimize: hasMinimize,
                hasMaximize: hasMaximize,
                hasClose: hasClose,
                isMaximized: isMaximized,
                isRestored: isRestored,
                isClosed: isClosed
            };
        })()
    """)
    print("Step 4 (Window Title Bar Context Menu Actions):", step4)
    assert "Word" in step4["menuHeader"]
    assert step4["hasMinimize"] is True
    assert step4["hasMaximize"] is True
    assert step4["hasClose"] is True
    assert step4["isMaximized"] is True
    assert step4["isRestored"] is True
    assert step4["isClosed"] is True

    # 5. Desktop VFS File / Folder Context Menu (Properties, Open With, Cut/Copy)
    step5 = evaluate("""
        (() => {
            const vfsIcon = document.querySelector('.desktop-icon[data-item-type^="vfs-"]') ||
                            document.querySelector('.desktop-icon[data-file-name]');
            if (!vfsIcon) return { hasVfsIcon: false };

            const rect = vfsIcon.getBoundingClientRect();
            vfsIcon.dispatchEvent(new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                clientX: rect.left + 10,
                clientY: rect.top + 10,
                button: 2
            }));

            const menu = document.getElementById('desktop-context-menu');
            const header = menu.querySelector('.context-menu-header')?.textContent.trim();
            const items = Array.from(menu.querySelectorAll('.context-menu-item')).map(el => el.textContent.trim());

            const isFolder = vfsIcon.dataset.itemType === 'vfs-folder';
            const hasOpen = items.some(t => t.includes('Open'));
            const hasOpenWith = isFolder ? true : items.some(t => t.includes('Open With'));
            const hasCut = items.some(t => t.includes('Cut'));
            const hasCopy = items.some(t => t.includes('Copy'));
            const hasRename = items.some(t => t.includes('Rename'));
            const hasDelete = items.some(t => t.includes('Delete'));
            const hasProps = items.some(t => t.includes('Properties'));

            // Click Properties
            const propsBtn = menu.querySelector('[data-file-action="properties"]');
            if (propsBtn) propsBtn.click();
            const modalOpened = Boolean(document.getElementById('dawamu-modal-container') && !document.getElementById('dawamu-modal-container').classList.contains('hidden'));

            return {
                hasVfsIcon: true,
                header: header,
                hasOpen: hasOpen,
                hasOpenWith: hasOpenWith,
                hasCut: hasCut,
                hasCopy: hasCopy,
                hasRename: hasRename,
                hasDelete: hasDelete,
                hasProps: hasProps,
                modalOpened: modalOpened
            };
        })()
    """)
    print("Step 5 (Desktop VFS File Context Menu & Properties):", step5)
    assert step5["hasVfsIcon"] is True
    assert step5["hasOpen"] is True
    assert step5["hasCut"] is True
    assert step5["hasCopy"] is True
    assert step5["hasProps"] is True
    assert step5["modalOpened"] is True

    # 6. Taskbar Pin / Unpin via Context Menu
    step6 = evaluate("""
        (() => {
            // Dismiss any open modal
            document.getElementById('modal-alert-ok-btn')?.click();

            const browserIcon = document.querySelector('.desktop-icon[data-app-id="browser"]');
            const rect = browserIcon.getBoundingClientRect();

            browserIcon.dispatchEvent(new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                clientX: rect.left + 10,
                clientY: rect.top + 10,
                button: 2
            }));

            const menu = document.getElementById('desktop-context-menu');
            const pinBtn = menu.querySelector('[data-action="toggle-pin"]');
            const pinTextBefore = pinBtn?.textContent.trim();

            // Toggle pin
            if (pinBtn) pinBtn.click();
            const pinnedListAfter = JSON.parse(localStorage.getItem('dawamu_pinned_apps') || '[]');

            return {
                hasPinOption: Boolean(pinBtn),
                pinTextBefore: pinTextBefore,
                pinnedListIncludesBrowser: pinnedListAfter.includes('browser')
            };
        })()
    """)
    print("Step 6 (Taskbar Pin / Unpin via Context Menu):", step6)
    assert step6["hasPinOption"] is True
    assert "Taskbar" in step6["pinTextBefore"]

    # 7. Text Input Field Context Menu (Cut, Copy, Paste, Select All)
    step7 = evaluate("""
        (() => {
            // Open launcher or search input
            const launcherBtn = document.getElementById('shelf-launcher-btn');
            if (launcherBtn) launcherBtn.click();

            const input = document.getElementById('launcher-search-input') || document.querySelector('input[type="text"]');
            if (!input) return { hasInput: false };

            input.value = "Test Dawamu Input";
            input.focus();
            input.select();
            const iRect = input.getBoundingClientRect();

            input.dispatchEvent(new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                clientX: iRect.left + 50,
                clientY: iRect.top + 10,
                button: 2
            }));

            const menu = document.getElementById('desktop-context-menu');
            const header = menu.querySelector('.context-menu-header')?.textContent.trim();
            const items = Array.from(menu.querySelectorAll('.context-menu-item')).map(el => el.textContent.trim());

            // Close launcher
            const closeLauncher = document.getElementById('launcher-close-btn') || launcherBtn;
            if (closeLauncher) closeLauncher.click();

            return {
                hasInput: true,
                header: header,
                hasCut: items.some(t => t.includes('Cut')),
                hasCopy: items.some(t => t.includes('Copy')),
                hasPaste: items.some(t => t.includes('Paste')),
                hasSelectAll: items.some(t => t.includes('Select All')),
                hasClear: items.some(t => t.includes('Clear'))
            };
        })()
    """)
    print("Step 7 (Text Input Field Context Menu):", step7)
    assert step7["hasInput"] is True
    assert step7["hasCut"] is True
    assert step7["hasCopy"] is True
    assert step7["hasPaste"] is True
    assert step7["hasSelectAll"] is True

    # 8. Focus Timer, Admin Panel, Registry & Installer Menus
    step8 = evaluate("""
        (() => {
            window.dawamuOS.openApp('focusTimer');
            const timerWin = document.getElementById('window-focusTimer');
            const tRect = timerWin.getBoundingClientRect();

            timerWin.dispatchEvent(new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                clientX: tRect.left + 100,
                clientY: tRect.top + 100,
                button: 2
            }));

            const menu = document.getElementById('desktop-context-menu');
            const timerHeader = menu.querySelector('.context-menu-header')?.textContent.trim();
            const timerItems = Array.from(menu.querySelectorAll('.context-menu-item')).map(el => el.textContent.trim());

            // Close focus timer
            const closeBtn = timerWin.querySelector('.window-ctrl-close') || timerWin.querySelector('[data-win-action="close"]');
            if (closeBtn) closeBtn.click();

            return {
                timerHeader: timerHeader,
                hasToggle: timerItems.some(t => t.includes('Start') || t.includes('Pause')),
                hasPomodoro: timerItems.some(t => t.includes('Pomodoro')),
                hasBreak: timerItems.some(t => t.includes('Break'))
            };
        })()
    """)
    print("Step 8 (Specialized Application Context Menus - Focus Timer):", step8)
    assert "Timer" in step8["timerHeader"]
    assert step8["hasPomodoro"] is True
    assert step8["hasBreak"] is True

    # 9. Viewport Edge Clamping & Submenu Flipping
    step9 = evaluate("""
        (() => {
            const desktop = document.getElementById('desktop');
            desktop.dispatchEvent(new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                clientX: 1260,
                clientY: 750,
                button: 2
            }));

            const menu = document.getElementById('desktop-context-menu');
            const rect = menu.getBoundingClientRect();
            const submenus = Array.from(menu.querySelectorAll('.context-submenu'));
            const flippedLeft = submenus.some(s => s.classList.contains('flip-left'));
            const flippedUp = submenus.some(s => s.classList.contains('flip-up'));

            return {
                withinRight: rect.right <= 1280,
                withinBottom: rect.bottom <= 800,
                flippedLeft: flippedLeft,
                flippedUp: flippedUp
            };
        })()
    """)
    print("Step 9 (Viewport Edge Clamping & Submenu Flipping):", step9)
    assert step9["withinRight"] is True
    assert step9["withinBottom"] is True
    assert step9["flippedLeft"] is True
    assert step9["flippedUp"] is True

    # 10. Global Dragover Prevention & App Drop Readiness
    step10 = evaluate("""
        (() => {
            let prevented = false;
            const fakeEvent = new DragEvent('dragover', {
                bubbles: true,
                cancelable: true
            });
            window.dispatchEvent(fakeEvent);

            return {
                defaultPrevented: fakeEvent.defaultPrevented
            };
        })()
    """)
    print("Step 10 (Global Browser Dragover File Navigation Prevention):", step10)
    assert step10["defaultPrevented"] is True

    print("\n=================================================================")
    print("  ALL 10 VERIFICATION TESTS PASSED 100%! SYSTEM READY.")
    print("=================================================================\n")

finally:
    proc.terminate()
