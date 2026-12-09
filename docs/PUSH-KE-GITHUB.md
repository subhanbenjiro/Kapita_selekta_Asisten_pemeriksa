# Cara push (jalankan di komputer Anda)
1. Di github.com: New repository, nama `kapita-selekta-asisten-datasheet-iot`, TANPA README/gitignore. Ikuti ketentuan dosen soal public/private.
2. Salin folder `src/` (kode) dan berkas lain dari ai-product ke folder repo ini. Pastikan .env dan PDF datasheet TIDAK ikut.
3. Periksa dulu: `python alat/cek_kesiapan.py`
4. Terminal:
```
cd kapita-selekta-asisten-datasheet-iot
git init -b main
git add README.md .gitignore data/DAFTAR-DOKUMEN.md docs
git commit -m "Rancangan sistem, set uji, kajian risiko (kerangka)"
git remote add origin https://github.com/USERNAME/kapita-selekta-asisten-datasheet-iot.git
git push -u origin main
```
5. Push bertahap sesuai progres, mis. setelah uji prompt:
```
git add prompts docs
git commit -m "Uji prompt v1: hasil dan tangkapan layar"
git push
```
Login memakai GitHub login/credential manager atau token pribadi Anda sendiri. Jangan kirim token ke siapa pun, termasuk ke Claude.
6. Cek hasil: buka link repo di jendela incognito dan pastikan tidak ada .env/kunci API/PDF di dalamnya.
