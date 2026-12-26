"""Chrome keyboard, clipboard, persistence and migration regression."""
import sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

url=sys.argv[1] if len(sys.argv)>1 else "http://localhost:3000"
with sync_playwright() as p:
    browser=p.chromium.launch(channel="chrome")
    t=browser.new_page(viewport=dict(width=1920,height=1080),permissions=["clipboard-read","clipboard-write"])
    t.set_default_timeout(5000)
    errors=[]
    t.on("pageerror",lambda e:errors.append(str(e)))
    def click(s):t.get_by_text(s,exact=True).first.click()
    def expect(s):t.get_by_text(s,exact=False).first.wait_for()
    def state():return t.evaluate("JSON.parse(localStorage['ojs-operasional-demo-v2']).state.sets.A")
    def paste(txt):
        t.evaluate("txt=>navigator.clipboard.writeText(txt)",txt)
        t.keyboard.press("Control+v")
        t.wait_for_timeout(250)
    def grid():
        t.locator("canvas").first.wait_for()
        t.wait_for_timeout(300)
    def tab(name):
        t.locator(".stats button").filter(has_text=name).click()
        grid()
    try:
        t.goto(url)
        grid()
        assert not t.get_by_text("Verifikasi Terpilih").count()
        assert not t.get_by_text("Kembalikan ke Draft").count()
        tab("Draft DO")
        t.mouse.dblclick(98,330,delay=70)
        t.locator("#portal textarea").first.wait_for()
        t.keyboard.type("000999",delay=50)
        t.keyboard.press("Tab")
        expect("Simpan Draft 1")
        t.keyboard.press("Enter")
        t.locator("#portal input").first.wait_for()
        t.keyboard.type("BH 8101 AA",delay=40)
        t.keyboard.press("Enter")
        click("Simpan Draft 1")
        assert state()["trips"][-1]["plate"]=="BH 8101 AA"
        t.reload()
        grid()
        assert state()["trips"][-1]["no"]=="000999"
        tab("Draft DO")
        t.get_by_label("Kolom",exact=True).select_option("Excel")
        t.mouse.click(95,330)
        data="\tBH 8101 AA\tBudi\tHendro\t2026-10-17\t2026-10-18\tSAS\tCMK\t14110\t362000\t500000\t300000\t714300\t0"
        paste("000999"+data+"\n001000"+data)
        expect("Simpan Draft 2")
        click("Simpan Draft 2")
        assert state()["trips"][-1]["no"]=="001000"
        assert state()["trips"][-1]["kg"]==14110
        t.mouse.dblclick(980,330,delay=70)
        assert t.locator("#portal textarea").first.input_value()=="14.110"
        t.keyboard.press("Escape")
        t.mouse.click(38,330)
        t.keyboard.down("Shift")
        t.mouse.click(38,365)
        t.keyboard.up("Shift")
        click("Verifikasi Terpilih")
        assert all(r["verified"] for r in state()["trips"])
        tab("Menunggu Mitra")
        assert not t.get_by_text("Kembalikan ke Draft").count()
        t.mouse.click(95,330)
        paste("9999")
        expect("terkunci")
        assert state()["trips"][0]["no"]=="004219"
        tab("Siap Invoice Mitra")
        t.mouse.click(95,330)
        t.once("dialog",lambda d:d.accept())
        click("Kembalikan ke Draft")
        grid()
        assert not state()["trips"][0]["verified"]
        assert not t.get_by_text("Kembalikan ke Draft").count()
        tab("Draft DO")
        t.mouse.dblclick(95,330,delay=70)
        assert not t.locator("#portal textarea").count()
        tab("Draft DO")
        t.mouse.click(95,330)
        click("Verifikasi Terpilih")
        assert state()["trips"][0]["verified"]
        t.get_by_label("Filter PT").select_option("SAS")
        t.wait_for_timeout(300)
        t.mouse.click(90,294)
        t.mouse.click(90,330)
        paste("004219")
        if t.locator("#portal textarea").count():
            t.keyboard.press("Tab")
        expect("Nomor DO sudah terdaftar")
        click("Buang duplikat")
        t.mouse.click(90,365)
        paste("001001\n001001")
        expect("Nomor DO sudah terdaftar")
        assert len(state()["trips"])==8
        t.evaluate("""() => {
         const k="ojs-operasional-demo-v2", w=JSON.parse(localStorage[k])
         w.version=1;delete w.state.sets.A.presets
         localStorage[k]=JSON.stringify(w)
         localStorage['do-tracker-demo-store']='{"state":{"deliveryOrders":[{"id":"old","doNumber":"00001"}]}}'
        }""")
        t.reload()
        grid()
        assert state()["presets"]==[] and len(state()["trips"])==8
        click("Master Data")
        click("Arsip lama")
        expect("00001")
        t.on("dialog",lambda d:d.accept())
        click("Reset Demo")
        t.wait_for_load_state()
        click("Arsip lama")
        expect("00001")
        t.evaluate("()=>{Storage.prototype.setItem=()=>{throw Error('quota')}}")
        t.get_by_label("Mode Demo").select_option("B")
        expect("Penyimpanan lokal gagal")
        assert len(state()["trips"])==6
        assert not errors
        print("Grid, migration, reset and quota OK")
    finally:
        print(ascii(errors[:2]))
        t.screenshot(path=Path(tempfile.gettempdir())/"ojs-grid-test.png")
