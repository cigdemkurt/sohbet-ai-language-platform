# Sohbet – Türkçe öğrenme uygulaması (prototip)

## Dosyalar
- `index.html` – uygulamanın kendisi (tasarım ve tüm ekranlar)
- `server.js` – sunucu: üyelik (e-posta + şifre), 7 gün ücretsiz deneme, Paddle abonelikleri; yapay zeka isteklerini Google Gemini API'ye iletir. Anahtarlar yalnızca burada durur, tarayıcıya gitmez.
- `data/` – kullanıcı hesapları (`users.json`). Kimseyle paylaşma, yedekle.
- `.env.example` – ayar dosyası örneği

## Çalıştırma (Windows)
1. Node.js 18 veya üstü kurulu olmalı (`node --version` ile kontrol et).
2. `.env.example` dosyasının bir kopyasını `.env` adıyla oluştur ve `GEMINI_API_KEY=` satırına anahtarını yaz.
   Anahtarı https://aistudio.google.com adresinden alabilirsin.
3. Bu klasörde terminal aç ve çalıştır:
   ```
   node server.js
   ```
4. Tarayıcıda aç: http://127.0.0.1:4317  (terminal penceresi açık kalmalı)

Sunucuyu durdurmak için terminalde `Ctrl + C`.

Port başka bir program tarafından kullanılıyorsa farklı bir numara ver: `node server.js 5050` ve http://127.0.0.1:5050 adresini aç.

## Notlar
- Sadece tasarımla uğraşacaksan anahtar gerekmez: sunucuyu anahtarsız da başlatabilirsin, sayfa açılır; sadece yapay zeka cevap vermez.
- `index.html` dosyasını çift tıklayıp açarsan da tasarımı görürsün, ama yapay zeka için `node server.js` gerekir.
- Sesli dinleme ve mikrofon tarayıcının kendi Türkçe sesini kullanır. En iyi sonuç Chrome veya Edge'de alınır.
- Kelime listesi ve seviye tarayıcıda saklanır (localStorage).
- Sunucu varsayılan olarak sadece bu bilgisayardan erişilebilir (127.0.0.1). İnternete koyarken `.env` içinde `HOST=0.0.0.0` ve `PUBLIC_URL=https://...` ayarla.
- Her kullanıcı günde en fazla 300 yapay zeka isteği yapabilir (`DAILY_LIMIT_PER_USER`). Bu, Gemini faturanı korur.

