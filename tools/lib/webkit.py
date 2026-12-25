"""A window with nothing in it but a page of WebKit (the engine of Safari), as large as SIZE says: the picture of a phone. tools/lib/webkit.mjs starts it.
SIZE=390x844   DATA=<folder for what the page saves>   FIRST=<file with a script that runs before every page>   AGENT=<name of the browser>
WK=4.1 is the engine of today; 4.0 is an older one, which is started without a graphics chip"""
import os, gi
OLD = os.environ.get("WK") == "4.0"
gi.require_version("Gtk", "3.0")
gi.require_version("WebKit2", "4.0" if OLD else "4.1")
from gi.repository import Gtk, WebKit2

width, height = map(int, os.environ.get("SIZE", "390x844").split("x"))
data = os.environ["DATA"]
context = WebKit2.WebContext(website_data_manager=WebKit2.WebsiteDataManager(base_data_directory=data + "/data", base_cache_directory=data + "/cache"))
context.set_automation_allowed(True)

settings = WebKit2.Settings()
settings.set_enable_webgl(True)
settings.set_enable_webaudio(True)
settings.set_enable_write_console_messages_to_stdout(True)
if OLD:
    settings.set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.NEVER)
if os.environ.get("AGENT"):
    settings.set_user_agent(os.environ["AGENT"])

scripts = WebKit2.UserContentManager()
with open(os.environ["FIRST"], encoding="utf8") as f:
    scripts.add_script(WebKit2.UserScript(f.read(), WebKit2.UserContentInjectedFrames.TOP_FRAME, WebKit2.UserScriptInjectionTime.START, None, None))

view = WebKit2.WebView(is_controlled_by_automation=True, web_context=context, settings=settings, user_content_manager=scripts)
view.connect("web-process-terminated", lambda v, why: print("GONE: the page ended by itself,", why.value_nick, flush=True))


def started(ctx, session):
    info = WebKit2.ApplicationInfo()
    info.set_name("phone")
    info.set_version(1, 0, 0)
    session.set_application_info(info)
    session.connect("create-web-view", lambda *a: view)


context.connect("automation-started", started)
window = Gtk.Window()
window.set_decorated(False)
window.set_default_size(width, height)
window.add(view)
window.move(0, 0)
window.show_all()
window.connect("destroy", Gtk.main_quit)
Gtk.main()
