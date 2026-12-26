"""Run against a running Next server with Playwright and local Chrome."""
import sys, tempfile
from pathlib import Path
import fitz
from playwright.sync_api import sync_playwright

url=sys.argv[1] if len(sys.argv)>1 else "http://localhost:3000"
with sync_playwright() as p:
    native="--native" in sys.argv
    browser=p.chromium.launch(channel="chrome",headless=not native,args=["--window-position=-3000,0"] if native else [])
    t=browser.new_page(viewport=dict(width=1366,height=768),permissions=["clipboard-read","clipboard-write"])
    t.set_default_timeout(8000)
    errors=[]
    t.on("pageerror",lambda e:errors.append(str(e)))
    t.on("console",lambda e:errors.append(e.text[:300]) if e.type=="error" else None)
    t.on("dialog",lambda d:d.accept())
    def click(s):t.get_by_text(s,exact=True).first.click()
    def expect(s):t.get_by_text(s,exact=False).first.wait_for()
    def field(s,v):t.get_by_label(s,exact=True).fill(v)
    def state():return t.evaluate("JSON.parse(localStorage['ojs-operasional-demo-v2']).state.sets.A")
    def pdf(needle=None):
        t.locator('iframe[src^="blob:"]').wait_for()
        with t.expect_download() as download:click("Unduh PDF")
        assert download.value.path().stat().st_size>1500
        if needle:
            data=download.value.path().read_bytes()
            assert needle in "".join(page.get_text() for page in fitz.open(stream=data,filetype="pdf"))
            assert t.locator("iframe").first.evaluate("async el=>(await (await fetch(el.src)).blob()).size")==len(data)
            if needle=="Rp240.493.626":
                t.wait_for_timeout(1500)
                if not native:
                    t.locator("iframe").first.evaluate("el=>{el.contentWindow.print=()=>{el.dataset.printed=el.src}}")
                click("Cetak")
                if native:
                    session=browser.new_browser_cdp_session()
                    t.wait_for_timeout(3000)
                    targets=session.send("Target.getTargets")["targetInfos"]
                    print([x["url"][:50] for x in targets])
                    assert any("chrome://print" in x["url"] for x in targets)
                    return
                assert t.locator("iframe").first.evaluate("el=>el.dataset.printed===el.src")
        click("Tutup")
    try:
        t.goto(url)
        t.locator('canvas').first.wait_for()
        t.wait_for_timeout(400)
        t.screenshot(path=Path(tempfile.gettempdir())/"ojs-grid.png")
        click("Accounting")
        expect("belum tersedia")
        t.go_back()
        t.reload()
        click("Tambah Baris")
        def type_cell(text):
            t.keyboard.type(text,delay=45)
            t.keyboard.press("Tab")
            t.wait_for_timeout(150)
        t.locator("#portal textarea").first.wait_for()
        type_cell("004219")
        expect("Nomor DO sudah terdaftar")
        click("Perbaiki nomor")
        t.locator("#portal textarea").first.wait_for()
        type_cell("0099")
        assert t.locator(".modal").count()==0
        click("Verifikasi Terpilih")
        expect("No. Polisi: Wajib diisi")
        t.wait_for_timeout(150)
        t.keyboard.press("Enter")
        t.get_by_role("combobox",name="No. Polisi").fill("8101")
        t.get_by_role("option",name="BH 8101 AA").click()
        t.keyboard.press("Enter")
        t.get_by_role("combobox",name="Supir").fill("Bud")
        t.keyboard.press("Enter")
        t.mouse.click(451,330)
        t.get_by_role("option",name="Hendro",exact=True).last.click()
        t.mouse.click(560,330)
        t.get_by_role("button",name="Bulan sebelumnya").click()
        expect("September 2026")
        t.get_by_role("button",name="Bulan berikutnya").click()
        t.get_by_role("button",name="17 Oktober 2026").click()
        t.mouse.click(680,330)
        assert t.get_by_role("button",name="16 Oktober 2026").is_disabled()
        t.get_by_role("button",name="18 Oktober 2026").click()
        t.mouse.click(797,330)
        t.get_by_role("option",name="SAS PT Simulasi").click()
        t.mouse.click(878,330)
        t.get_by_role("option",name="CMK CMK/NIASO").click()
        type_cell("14110")
        type_cell("362000")
        type_cell("500000")
        type_cell("300000")
        type_cell("714300")
        click("Verifikasi Terpilih")
        trip=state()["trips"][-1]
        assert trip["no"]=="0099" and trip["verified"] and trip["mine"]=="SAS"
        assert trip["load"]=="2026-10-17" and trip["unload"]=="2026-10-18"
        assert trip["kg"]==14110 and trip["amp"]==362000 and trip["gas"]==500000
        click("Reset Demo")
        t.wait_for_load_state()
        click("Invoice Tambang")
        expect("Menunggu Invoice Mitra · 6")
        click("Invoice Mitra")
        for i in range(2):
            click("Buat Invoice")
            field("Bank","Bank Demo")
            field("Nomor Rekening","001234")
            field("Atas Nama","Contoh")
            click("Simpan Draft")
            assert len(state()["issued"])==i
            click("Pratinjau")
            pdf()
            click("Terbitkan Invoice Mitra")
            expect("AJC · "+["2","5"][i]+" siap")
            if i==0:
                t.reload()
                expect("Siap Ditagih · 3")
        click("Lanjut ke Invoice Tambang →")
        click("Buat Invoice")
        click("Ringkasan")
        assert t.locator("details").count()==4
        expect("67,380 ton")
        click("Terbitkan Invoice Tambang")
        click("Cetak / Unduh PDF")
        pdf("004219")
        assert len(state()["issued"])==3
        t.reload()
        click("Riwayat · 1")
        click("Buka")
        click("Cetak / Unduh PDF")
        pdf()
        click("Delivery Order")
        t.get_by_label("Kolom",exact=True).select_option("Status")
        t.wait_for_timeout(400)
        t.mouse.click(340,330)
        expect("Cetak / Unduh PDF")
        expect("001234")
        t.reload()
        expect("001234")
        click("Invoice Tambang")
        t.get_by_label("Mode Demo").select_option("C")
        click("Buat Invoice")
        expect("Rp240.593.626")
        field("DP 111623","100.000")
        expect("Rp240.493.626")
        click("Pratinjau")
        pdf("Rp240.493.626")
        print("Browser flow OK")
    finally:
        print(ascii(errors[:4]))
        t.screenshot(path=Path(tempfile.gettempdir())/"ojs-last.png")
        assert not errors
