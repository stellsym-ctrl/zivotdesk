import Cocoa
import WebKit
import UniformTypeIdentifiers

final class Controller: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    var window: NSWindow!
    var web: WKWebView!

    func applicationDidFinishLaunching(_ notification: Notification) {
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "exportBank")
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1060, height: 800),
                          styleMask: [.titled, .closable, .resizable, .miniaturizable],
                          backing: .buffered, defer: false)
        window.title = "ZÏVOT Desk"
        window.minSize = NSSize(width: 400, height: 460)
        window.contentView = web
        window.center()
        window.setFrameAutosaveName("ZivotDeskMain")
        window.makeKeyAndOrderFront(nil)
        let menu = NSMenu()
        let app = NSMenuItem()
        menu.addItem(app)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "Quit ZÏVOT Desk", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        app.submenu = appMenu
        let edit = NSMenuItem()
        menu.addItem(edit)
        let editMenu = NSMenu(title: "Edit")
        for (name, selector, key) in [("Cut", "cut:", "x"), ("Copy", "copy:", "c"), ("Paste", "paste:", "v"), ("Select All", "selectAll:", "a")] {
            editMenu.addItem(withTitle: name, action: NSSelectorFromString(selector), keyEquivalent: key)
        }
        edit.submenu = editMenu
        NSApp.mainMenu = menu
        if let page = Bundle.main.url(forResource: "Desk", withExtension: "html") {
            web.loadFileURL(page, allowingReadAccessTo: page)
        }
        NSApp.activate(ignoringOtherApps: true)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let local = Bundle.main.url(forResource: "Desk", withExtension: "html")
        decisionHandler(action.request.url == local ? .allow : .cancel)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "exportBank", message.frameInfo.isMainFrame,
              let data = message.body as? String else { return }
        let panel = NSSavePanel()
        panel.nameFieldStringValue = "zivot-decision-bank.json"
        panel.allowedContentTypes = [.json]
        panel.beginSheetModal(for: window) { response in
            guard response == .OK, let url = panel.url else { return }
            do { try data.write(to: url, atomically: true, encoding: .utf8) }
            catch { NSAlert(error: error).runModal() }
        }
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

let app = NSApplication.shared
let controller = Controller()
app.delegate = controller
app.setActivationPolicy(.regular)
app.run()

