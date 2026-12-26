"""DO photo upload, persistence and Tambang PDF appendix (local Chrome)."""
import io
import sys
import tempfile
from pathlib import Path
import fitz
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

url=sys.argv[1] if len(sys.argv)>1 else "http://localhost:3000"
def sample(color):
    image=Image.new("RGB",(850,1100),"white")
    draw=ImageDraw.Draw(image)
    draw.rectangle((50,50,800,1050),outline=color,width=15)
    draw.text((120,160),"BUKTI DO 004219",fill=color)
    out=io.BytesIO()
    image.save(out,format="PNG")
    return out.getvalue()
with sync_playwright() as p:
    b=p.chromium.launch(channel="chrome")
    t=b.new_page(viewport={"width":1366,"height":768},accept_downloads=True)
    errors=[]
    t.on("pageerror",lambda e:errors.append(str(e)))
    t.on("dialog",lambda d:d.accept())
    def click(text): t.get_by_text(text,exact=True).first.click()
    def state():return t.evaluate("JSON.parse(localStorage['ojs-operasional-demo-v2']).state.sets.A")
    try:
        t.goto(url)
        t.locator("canvas").first.wait_for()
        t.locator(".stats button").filter(has_text="Siap Invoice Mitra").click()
        t.mouse.click(95,330)
        click("Kembalikan ke Draft")
        t.get_by_label("Kolom").select_option("Tambang")
        t.mouse.click(534,330)
        t.get_by_role("dialog",name="Bukti DO").wait_for()
        t.get_by_label("Pilih foto DO").set_input_files([
            {"name":"first.png","mimeType":"image/png","buffer":sample("black")},
            {"name":"second.png","mimeType":"image/png","buffer":sample("navy")},
        ])
        t.get_by_text("2 / 4 foto").wait_for()
        assert t.get_by_role("dialog",name="Bukti DO").locator("img").count()==2
        t.get_by_label("Pilih foto DO").set_input_files([
            {"name":"invalid.gif","mimeType":"image/gif","buffer":b"GIF89a"}
        ])
        t.get_by_role("dialog",name="Bukti DO").get_by_text("Gunakan foto JPG, PNG, atau WebP.").wait_for()
        assert t.get_by_role("dialog",name="Bukti DO").locator("img").count()==2
        t.get_by_label("Pilih foto DO").set_input_files([
            {"name":f"extra-{i}.png","mimeType":"image/png","buffer":sample("black")} for i in range(3)
        ])
        t.get_by_role("dialog",name="Bukti DO").get_by_text("Maksimal 4 foto per DO.").wait_for()
        assert t.get_by_role("dialog",name="Bukti DO").locator("img").count()==2
        t.get_by_role("dialog",name="Bukti DO").get_by_role("button",name="Simpan Draft").click()
        assert len(state()["trips"][0]["images"])==2
        assert state()["trips"][0]["images"][0]["data"].startswith("data:image/jpeg;base64,")
        t.reload()
        t.locator("canvas").first.wait_for()
        t.locator(".stats button").filter(has_text="Draft DO").click()
        t.get_by_label("Kolom").select_option("Tambang")
        t.mouse.click(535,330)
        t.get_by_text("2 / 4 foto").wait_for()
        click("Tutup")
        t.mouse.click(95,330)
        click("Verifikasi Terpilih")
        assert state()["trips"][0]["verified"]
        assert len(state()["trips"][0]["images"])==2
        click("Invoice Mitra")
        click("Buat Invoice")
        t.get_by_label("Bank",exact=True).fill("Bank Simulasi")
        t.get_by_label("Nomor Rekening",exact=True).fill("00123")
        t.get_by_label("Atas Nama",exact=True).fill("Contoh")
        click("Terbitkan Invoice Mitra")
        click("Lanjut ke Invoice Tambang →")
        click("Buat Invoice")
        click("Terbitkan Invoice Tambang")
        click("Cetak / Unduh PDF")
        t.locator('iframe[src^="blob:"]').wait_for()
        with t.expect_download() as download: click("Unduh PDF")
        pdf=fitz.open(stream=download.value.path().read_bytes(),filetype="pdf")
        Path(tempfile.gettempdir(),"ojs-evidence.pdf").write_bytes(download.value.path().read_bytes())
        assert len(pdf)==4,len(pdf)
        assert "Bukti DO: 004219" in pdf[-1].get_text()
        assert "Bukti DO: 004219" in pdf[-2].get_text()
        assert len(pdf[-1].get_images())>=1 and len(pdf[-2].get_images())>=1, [len(x.get_images()) for x in pdf]
        assert "Lampiran 1" in pdf[-3].get_text()
        click("Tutup")
        t.reload()
        click("Riwayat · 1")
        click("Buka")
        click("Cetak / Unduh PDF")
        with t.expect_download() as download: click("Unduh PDF")
        again=fitz.open(stream=download.value.path().read_bytes(),filetype="pdf")
        assert len(again)==4 and again[-1].get_text()==pdf[-1].get_text()
        assert not errors,errors
        print("Evidence upload, two labelled images, persistence, PDF reprint OK")
    finally:
        b.close()
