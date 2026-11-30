# RutaViva Premium — cómo encenderlo

Estado: **apagado** (`premium.js` → `CONFIG.on = false`). Con eso la app sigue 100 % gratis.
Para ver el muro sin cobrar: abrir la app con `?premium=preview` (y `?premium=off` para sacarlo).

Premium incluye: plan de entrenamiento personalizado y elegir bici gravel / MTB.
Precio previsto: US$ 3,99/mes o US$ 29/año, 7 días de prueba.

## 1. Lemon Squeezy (lo hace Seba: datos bancarios y de pago)
1. Crear cuenta en lemonsqueezy.com y la tienda "RutaViva". Cargar el cobro (banco en Argentina o PayPal).
2. Products → New product "RutaViva Premium" → tipo **Subscription**, con dos variantes:
   - Mensual US$ 3,99 cada 1 mes, trial 7 días.
   - Anual US$ 29 cada 1 año, trial 7 días.
3. Copiar el link "Share" de cada variante (https://TIENDA.lemonsqueezy.com/buy/...).

## 2. Base de datos
Ejecutar `supabase/migraciones/2026-11-30_premium.sql` en el SQL editor (crea `suscripciones` y `rv_es_premium()`).

## 3. Webhook
1. Desplegar `supabase/functions/lemon-webhook` con **verify_jwt = false**.
2. En Lemon → Settings → Webhooks → URL `https://aaabcjynoimkhrisyyhd.supabase.co/functions/v1/lemon-webhook`,
   eventos `subscription_*` y `subscription_payment_success`, inventar un signing secret.
3. Guardar ese secret en Supabase → Edge Functions → Secrets como `LEMON_WEBHOOK_SECRET`
   (opcional `LEMON_VARIANT_ANUAL` = id de la variante anual).

## 4. Encender
En `premium.js`: pegar `monthlyUrl` y `yearlyUrl`, poner `on: true`, actualizar el `?v=` en index.html, subir.
Probar con el modo test de Lemon (tarjeta 4242 4242 4242 4242) antes de pasar a modo real.
