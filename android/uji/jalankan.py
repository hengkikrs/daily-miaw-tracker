"""Menguji jendela alarm dan notifikasinya di emulator, dengan server.js dan versi debug aplikasi.

Yang diperiksa: Selesai terkunci sebelum Mulai, detik berjalan di jendela dan di notifikasi, lalu
centang dan lamanya sampai ke tabel data. Butuh emulator yang sudah menyala, adb, dan node.
Jalankan: python3 android/uji/jalankan.py <berkas apk debug> <folder hasil>
"""
import json
import re
import subprocess
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta
from pathlib import Path

PAKET = 'id.my.daily_miaw_tracker'
APK, HASIL = sys.argv[1], Path(sys.argv[2])
HASIL.mkdir(parents=True, exist_ok=True)
gagal = []


def adb(*perintah, wajib=True):
    h = subprocess.run(['adb', *perintah], capture_output=True, text=True, errors='replace', timeout=120)
    if wajib and h.returncode:
        raise SystemExit(f'adb {" ".join(perintah)}: {h.stdout}{h.stderr}')
    return h.stdout


def sh(perintah, wajib=False):
    return adb('shell', perintah, wajib=wajib)


def cek(nama, benar, rincian=''):
    print(('LULUS  ' if benar else 'GAGAL  ') + nama + (f'  [{rincian}]' if rincian else ''), flush=True)
    if not benar:
        gagal.append(nama)


def gambar(nama):
    isi = subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout
    (HASIL / f'{nama}.png').write_bytes(isi)


def layar():
    """Isi layar. Detik yang berjalan kadang membuat uiautomator menolak, jadi dicoba beberapa kali."""
    for _ in range(8):
        if 'dumped to' in sh('uiautomator dump /sdcard/layar.xml 2>&1'):
            return list(ET.fromstring(sh('cat /sdcard/layar.xml')).iter('node'))
    print('  layar tidak terbaca', flush=True)
    return []


def cari(teks, simpul=None):
    for n in simpul if simpul is not None else layar():
        if n.get('text', '').lower() == teks.lower():
            return n
    return None


def tunggu(teks, detik):
    akhir = time.time() + detik
    while time.time() < akhir:
        n = cari(teks)
        if n is not None:
            return n
        time.sleep(1)
    return None


def tengah(n):
    x1, y1, x2, y2 = map(int, re.findall(r'\d+', n.get('bounds')))
    return (x1 + x2) // 2, (y1 + y2) // 2


def ketuk(titik):
    sh(f'input tap {titik[0]} {titik[1]}')


def keadaan():
    with urllib.request.urlopen('http://127.0.0.1:4001/uji/keadaan', timeout=20) as r:
        return json.load(r)


def kebiasaan(nama):
    """Kebiasaan bulan ini menurut tabel data."""
    baris = keadaan()['baris'].get('akun-uji')
    if not baris:
        return {}
    tahun = baris['state']['years']
    bulan = tahun[max(tahun, key=int)]['months']
    return next((h for h in bulan[max(bulan, key=int)]['categories']['daily'] if h['name'] == nama), {})


def tunggu_centang(nama, detik):
    akhir = time.time() + detik
    while time.time() < akhir:
        h = kebiasaan(nama)
        if h.get('spent'):
            return h
        time.sleep(3)
    return kebiasaan(nama)


def detik_tampil(simpul):
    for n in simpul:
        if re.fullmatch(r'\d+:\d\d(:\d\d)?', n.get('text', '')) and 'Chronometer' in n.get('class', '') or n.get('resource-id', '') == 'android:id/chronometer':
            return n.get('text')
    return ''


def ke_detik(teks):
    jumlah = 0
    for bagian in teks.split(':'):
        jumlah = jumlah * 60 + int(bagian)
    return jumlah


server = subprocess.Popen(['node', str(Path(__file__).with_name('server.js'))])
try:
    print(adb('install', '-r', APK).strip())
    sh(f'pm grant {PAKET} android.permission.POST_NOTIFICATIONS')
    sh(f'appops set {PAKET} SYSTEM_ALERT_WINDOW allow')
    sh(f'appops set {PAKET} USE_FULL_SCREEN_INTENT allow')
    for skala in ('window_animation_scale', 'transition_animation_scale', 'animator_duration_scale'):
        sh(f'settings put global {skala} 0')

    kini = datetime.strptime(sh('date "+%Y-%m-%d %H:%M:%S"').strip(), '%Y-%m-%d %H:%M:%S')
    satu = (kini + timedelta(seconds=150)).replace(second=0)
    dua = satu + timedelta(minutes=5)
    print(f'jam HP {kini}, alarm {satu:%H:%M} dan {dua:%H:%M}', flush=True)
    sh(f"am start -n {PAKET}/.MainActivity -d 'http://10.0.2.2:4001/?jam={satu:%H:%M},{dua:%H:%M}'")
    akhir = time.time() + 90
    while time.time() < akhir and not keadaan()['siap']:
        time.sleep(2)
    siap = keadaan()['siap']
    cek('situs memasang jadwal alarm', bool(siap))
    gambar('1-situs')
    sh('input keyevent KEYCODE_HOME')

    # ---- Jendela alarm ----
    print('menunggu alarm pertama', flush=True)
    mulai = tunggu('Mulai', 200)
    time.sleep(1)
    gambar('2-jendela-sebelum-mulai')
    isi = layar()
    teks = [n.get('text') for n in isi if n.get('text')]
    print('  tulisan:', teks, flush=True)
    selesai = cari('Selesai', isi)
    cek('jendela alarm muncul dengan Mulai dan Selesai', mulai is not None and selesai is not None)
    cek('Selesai terkunci sebelum Mulai', selesai is not None and selesai.get('enabled') == 'false')
    cek('rata-rata tertulis di jendela', any('11 mnt 15 dtk' in t for t in teks))
    titik_selesai = tengah(selesai)
    ketuk(titik_selesai)
    time.sleep(2)
    cek('mengetuk Selesai yang terkunci tidak berpengaruh', cari('Mulai') is not None and not kebiasaan('Olahraga').get('spent'))
    ketuk(tengah(cari('Mulai')))
    time.sleep(3)
    gambar('3-jendela-berjalan')
    isi = layar()
    a = detik_tampil(isi)
    selesai = cari('Selesai', isi)
    cek('Selesai bisa ditekan setelah Mulai', selesai is not None and selesai.get('enabled') == 'true')
    cek('Mulai berganti menjadi detik', bool(a) and cari('Mulai', isi) is None, a)

    # ---- Notifikasi dengan detik ----
    sh('input keyevent KEYCODE_HOME')
    time.sleep(1)
    sh('cmd statusbar expand-notifications')
    time.sleep(2)
    gambar('4-notifikasi-berjalan')
    isi = layar()
    b = detik_tampil(isi)
    time.sleep(4)
    c = detik_tampil(layar())
    gambar('5-notifikasi-beberapa-detik-kemudian')
    cek('detik berjalan di notifikasi', bool(b) and bool(c) and ke_detik(c) > ke_detik(b), f'{b} lalu {c}')
    catatan = sh('dumpsys notification --noredact')
    (HASIL / 'notifikasi.txt').write_text('\n'.join(x for x in catatan.splitlines() if re.search(r'NotificationRecord|showChronometer|android.title=|android.text=|actions=|flags=', x)))
    selesai = cari('Selesai')
    cek('notifikasi punya tombol Selesai', selesai is not None)
    if selesai is not None:
        ketuk(tengah(selesai))
    h = tunggu_centang('Olahraga', 90)
    lama = next(iter((h.get('spent') or {}).values()), 0)
    cek('centang dan lamanya tersimpan di akun', any(h.get('slots', [])) and 5 <= lama <= 240, f'{lama} detik')
    time.sleep(1)
    cek('notifikasi hilang setelah Selesai', 'showChronometer=Boolean (true)' not in sh('dumpsys notification --noredact'))
    sh('cmd statusbar collapse')

    # ---- Tanpa jendela: hanya notifikasi ----
    sh(f'appops set {PAKET} SYSTEM_ALERT_WINDOW deny')
    print('menunggu alarm kedua', flush=True)
    akhir = time.time() + 400
    while time.time() < akhir and 'Membaca buku' not in sh('dumpsys notification --noredact'):
        time.sleep(2)
    time.sleep(1)
    gambar('6-notifikasi-baru-berbunyi')
    sh('cmd statusbar expand-notifications')
    time.sleep(2)
    isi = layar()
    gambar('7-notifikasi-sebelum-mulai')
    mulai = cari('Mulai', isi)
    cek('notifikasi alarm punya Mulai dan belum punya Selesai', mulai is not None and cari('Selesai', isi) is None)
    if mulai is not None:
        ketuk(tengah(mulai))
    time.sleep(4)
    sh('cmd statusbar expand-notifications')
    time.sleep(2)
    gambar('8-notifikasi-sesudah-mulai')
    isi = layar()
    d = detik_tampil(isi)
    selesai = cari('Selesai', isi)
    cek('setelah Mulai, notifikasinya menghitung dan punya Selesai', bool(d) and selesai is not None, d)
    if selesai is not None:
        ketuk(tengah(selesai))
    h = tunggu_centang('Membaca buku', 90)
    lama = next(iter((h.get('spent') or {}).values()), 0)
    cek('centang dari notifikasi tersimpan di akun', any(h.get('slots', [])) and 2 <= lama <= 120, f'{lama} detik')
    sh('cmd statusbar collapse')

    # ---- Hasilnya di tracker ----
    sh(f"am start -n {PAKET}/.MainActivity -d 'http://10.0.2.2:4001/?buka=habits'")
    time.sleep(12)
    gambar('9-tracker')
    cek('halaman tanpa galat', not keadaan()['galat'], ' | '.join(keadaan()['galat'])[:300])
    galat = [x for x in adb('logcat', '-d', wajib=False).splitlines() if 'AndroidRuntime' in x or ('FATAL' in x and PAKET in x)]
    (HASIL / 'galat-aplikasi.txt').write_text('\n'.join(galat))
    cek('aplikasi tidak berhenti mendadak', not any(PAKET in x for x in galat))
finally:
    server.terminate()

print(f'{len(gagal)} gagal' if gagal else 'semua lulus')
raise SystemExit(1 if gagal else 0)
