# Prime Klasik 11v11 Online

## Bilgisayarda çalıştırma (Node.js 18+)
    npm install
    npm start
Tarayıcıda http://localhost:3000 adresini açın. İki sekme ile deneyebilirsiniz (iki pencereyi yan yana koyun).
Aynı Wi‑Fi'daki telefon: http://BİLGİSAYARIN_IP_ADRESİ:3000

## İnternete açma (örnek: Render.com)
1. Bu klasörü (node_modules hariç) bir GitHub deposuna yükleyin.
2. Render > New > Web Service > depoyu seçin.
3. Build: `npm install`, Start: `npm start`. Verilen https adresini arkadaşınıza gönderin.

Tek sunucu örneği çalıştırın: odalar bellekte tutulur, sunucu yeniden başlarsa maçlar biter.
Netlify/GitHub Pages gibi yalnız statik barındırma online modu çalıştırmaz.

## Nasıl çalışır
- Maç motoru sunucuda çalışır (motoru public/index.html içinden okur). İstemci yalnız tuş gönderir: skor, süre ve fizik hileyle değiştirilemez.
- Oda kuran ev sahibidir; takımını menüdeki seçimle belirler, süreyi de o seçer.
- Bağlantı koparsa maç 20 sn durur; dönmezse yapay zeka devralır. Sayfayı yenilemek maça geri döndürmez.
# Render deploy
1. Repository > Render Dashboard > New + > Web Service
2. `prime-klasik-1` repositorysini seccin.
3. Build: `npm install`
4. Start: `npm start`
5. Render adresini arkadaslarinizla paylasin.
Not: GitHub Pages/Netlify statik barindirma cunku Socket.IO sunucusunu calistirmiyor.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/kaaninho771-sudo/prime-klasik-1)
