// LuiggyMarket · i18n.js — Español (por defecto) / English.
// Traduce la interfaz en vivo: textos, placeholders y etiquetas, incluidos los diálogos que se crean después.
// El texto escrito por los usuarios (productos, reseñas, perfiles) NUNCA se traduce ni se modifica salvo que coincida
// exactamente con una frase de la interfaz. Las categorías usan su nombre en inglés (CMS → Categorías → "Nombre en inglés").
const KEY = 'lm_lang';
const pick = () => { try { const s = localStorage.getItem(KEY); if (s === 'es' || s === 'en') return s; } catch { /* sin almacenamiento */ } return 'es'; };  // siempre español por defecto; el inglés solo si el visitante pulsa el botón 🌐
let LANG = pick();
export const getLang = () => LANG;
export const isEn = () => LANG === 'en';
/** Elige texto según el idioma: tx('Hola', 'Hello') */
export const tx = (es, en) => (LANG === 'en' && en ? en : es);

// ---------- Frases exactas (ES → EN) ----------
const D = {
  // Cabecera, tienda y carrito
  'Buscar productos…': 'Search products…', 'Buscar': 'Search', 'Instalar App': 'Install app', '＋ Vender': '＋ Sell', '👤 Cuenta': '👤 Account',
  'Rastrear mi pedido': 'Track my order', 'Precio mín.': 'Min. price', 'Precio máx.': 'Max. price', 'Precio mínimo': 'Minimum price', 'Precio máximo': 'Maximum price',
  'Tu carrito': 'Your cart', 'Seguir comprando': 'Keep shopping', 'Finalizar compra': 'Checkout',
  '🔒 Conexión cifrada · Tus datos bancarios nunca se muestran completos · Compra Protegida LuiggyMarket': '🔒 Encrypted connection · Your bank details are never shown in full · LuiggyMarket Protected Purchase',
  'La tienda aún no está conectada.': 'The store is not connected yet.', 'No se pudo cargar la tienda. Revisa tu conexión e inténtalo de nuevo.': 'The store could not be loaded. Check your connection and try again.',
  'Todo': 'All', 'Otros': 'Other', 'No hay publicaciones todavía.': 'No listings yet.', '🏪 Tienda oficial': '🏪 Official store', 'Agregar': 'Add',
  '🎉 ¡Envío gratis!': '🎉 Free shipping!', 'Cerrar': 'Close', 'Recién llegado': 'Just arrived', 'Oferta del día': 'Deal of the day', 'Compra Protegida LuiggyMarket': 'LuiggyMarket Protected Purchase',
  // Categorías iniciales (si no hay nombre en inglés en la base)
  'Electrónica': 'Electronics', 'Celulares y accesorios': 'Phones & accessories', 'Celulares': 'Phones', 'Computadoras': 'Computers', 'Hogar y muebles': 'Home & furniture', 'Hogar': 'Home',
  'Electrodomésticos': 'Appliances', 'Ropa y calzado': 'Clothing & shoes', 'Ropa': 'Clothing', 'Moda': 'Fashion', 'Belleza y salud': 'Beauty & health', 'Belleza': 'Beauty',
  'Vehículos y repuestos': 'Vehicles & parts', 'Vehículos': 'Vehicles', 'Inmuebles': 'Real estate', 'Deportes': 'Sports', 'Juguetes y bebés': 'Toys & baby', 'Juguetes': 'Toys',
  'Alimentos y bebidas': 'Food & drinks', 'Alimentos': 'Food', 'Mascotas': 'Pets', 'Herramientas': 'Tools', 'Servicios': 'Services', 'Empleos': 'Jobs',
  // Pedido
  'Nombre': 'Name', 'Teléfono / WhatsApp': 'Phone / WhatsApp', 'Correo': 'Email', 'Entrega': 'Delivery', 'Envío a domicilio': 'Home delivery', 'Retiro en tienda': 'Store pickup',
  'Dirección (si es a domicilio)': 'Address (for home delivery)', '🔒 Tu cuenta bancaria (para validar y reembolsar)': '🔒 Your bank account (to verify and refund)', 'Banco': 'Bank',
  'Tipo de cuenta': 'Account type', 'Ahorros': 'Savings', 'Corriente': 'Checking', 'Número de cuenta (solo dígitos/guiones)': 'Account number (digits/hyphens only)', 'Titular': 'Account holder',
  'Paga a una de estas cuentas:': 'Pay to one of these accounts:', 'Copiar': 'Copy', 'Comprobante (JPG/PNG/WebP, máx. 5 MB)': 'Payment receipt (JPG/PNG/WebP, max. 5 MB)',
  'Revisa nombre, teléfono, correo y cuenta (solo dígitos/guiones).': 'Check your name, phone, email and account (digits/hyphens only).', 'Sube un comprobante JPG/PNG/WebP de máximo 5 MB.': 'Upload a JPG/PNG/WebP receipt of up to 5 MB.',
  '¡Pedido recibido!': 'Order received!', 'Tu código:': 'Your code:', 'Enviar por WhatsApp': 'Send via WhatsApp', 'Guarda el código para rastrear tu pedido.': 'Save the code to track your order.',
  'Código inválido.': 'Invalid code.', 'Consultar': 'Check', 'No encontrado.': 'Not found.',
  'pendiente': 'pending', 'pagado': 'paid', 'enviado': 'shipped', 'entregado': 'delivered', 'cancelado': 'cancelled',
  'Error del servidor': 'Server error', 'Captcha inválido': 'Invalid captcha', 'Servidor sin configurar': 'Server not configured', 'producto no disponible': 'product not available', 'carrito inválido': 'invalid cart',
  // Detalle de publicación
  'Agregar al carrito': 'Add to cart', 'Ver ubicación': 'View location', '▶ Ver video': '▶ Watch video', 'Reseñas verificadas': 'Verified reviews', 'Aún sin reseñas.': 'No reviews yet.',
  '💬 Contactar al vendedor': '💬 Contact the seller', '🚩 Reportar estafa': '🚩 Report a scam',
  'Código de tu pedido entregado (LM-2026-1000)': 'Code of your delivered order (LM-2026-1000)', 'Tu nombre': 'Your name', 'Tu opinión': 'Your review', 'Deja tu reseña': 'Leave a review', 'Publicar reseña': 'Post review',
  '¡Gracias! Tu reseña fue publicada.': 'Thank you! Your review was posted.', 'Ya reseñaste este producto con ese pedido.': 'You already reviewed this product with that order.', 'pedido no válido': 'invalid order',
  'Cuenta qué pasó: qué compraste, cuánto pagaste, cómo te contactaron…': 'Tell us what happened: what you bought, how much you paid, how they contacted you…', 'Pruebas: capturas o comprobantes (hasta 5)': 'Evidence: screenshots or receipts (up to 5)',
  'Enviar denuncia': 'Submit report', 'Máximo 5 imágenes.': 'Maximum 5 images.', 'Describe lo ocurrido.': 'Describe what happened.', 'Reportando a:': 'Reporting:',
  'Denuncia enviada. El administrador te responderá en "Contacto con el administrador" y por tu correo o WhatsApp.': 'Report sent. The administrator will reply in "Contact the administrator" and by your email or WhatsApp.',
  'Ya tienes una denuncia abierta contra este perfil.': 'You already have an open report against this profile.',
  'Solo el administrador ve tu denuncia. Si la comprueba, se activa una alarma visible para todos los usuarios.': 'Only the administrator sees your report. If it is confirmed, an alert visible to all users is activated.',
  // Mensajes y alarmas
  'Contacto con el administrador': 'Contact the administrator', '✉️ Contacto con el administrador': '✉️ Contact the administrator', 'Escribe al administrador…': 'Write to the administrator…', 'Administrador': 'Administrator', 'Tú': 'You',
  'Sin mensajes todavía.': 'No messages yet.', 'Enviar': 'Send', 'Ver quiénes': 'See who', '🚨 Perfiles con alarma': '🚨 Profiles with an alert',
  // Cuenta
  'Correo (Gmail)': 'Email (Gmail)', 'Contraseña (mín. 8)': 'Password (min. 8)', 'Nombre público': 'Public name', 'Quiero comprar (cuenta de cliente)': 'I want to buy (customer account)', 'Quiero vender (cuenta de vendedor)': 'I want to sell (seller account)',
  'Entrar': 'Sign in', 'Crear cuenta': 'Create account', 'Crear cuenta y enviar código': 'Create account and send code', 'Tu cuenta': 'Your account',
  'Crea tu cuenta con un código que enviamos a tu correo. Después completas tu perfil de cliente o de vendedor.': 'Create your account with a code we send to your email. Then complete your customer or seller profile.',
  'Escribe un correo válido.': 'Enter a valid email.', 'La contraseña debe tener al menos 8 caracteres.': 'The password must have at least 8 characters.', 'Escribe tu nombre público.': 'Enter your public name.',
  'Ese correo ya está registrado: entra con tu contraseña.': 'That email is already registered: sign in with your password.',
  'Falta confirmar tu correo: crea la cuenta de nuevo para recibir otro código.': 'Your email is not confirmed yet: we sent you a new code.',
  'Código del correo': 'Code from the email', 'Verificar y continuar': 'Verify and continue', 'Reenviar código': 'Resend code', 'Verifica tu correo': 'Verify your email',
  'Escribe el código numérico que llegó a tu correo.': 'Enter the numeric code that arrived in your email.', 'Código incorrecto o vencido. Pide uno nuevo.': 'Incorrect or expired code. Request a new one.',
  'Código reenviado. Revisa también spam.': 'Code resent. Check your spam folder too.', 'Si el correo trae un enlace en lugar del código, ábrelo: también activa tu cuenta.': 'If the email contains a link instead of a code, open it: it also activates your account.',
  'Tu correo aún no está confirmado: te enviamos un código nuevo.': 'Your email is not confirmed yet: we sent you a new code.', 'El enlace venció o ya se usó. Crea la cuenta de nuevo para recibir otro código.': 'The link has expired or was already used. Create the account again to receive another code.',
  'No encontramos tu perfil. Cierra sesión y vuelve a entrar; si sigue igual, avisa a la tienda.': 'We could not find your profile. Sign out and sign in again; if it persists, let the store know.',
  '¡Cuenta verificada!': 'Account verified!', 'Cerrar sesión': 'Sign out', 'Mi perfil': 'My profile', 'Guardar perfil': 'Save profile', 'Foto de perfil': 'Profile photo',
  'WhatsApp (con código de país)': 'WhatsApp (with country code)', 'WhatsApp (para que te contacten)': 'WhatsApp (so people can contact you)', 'Barrio, ciudad': 'Neighborhood, city', 'Ubicación': 'Location', 'Acerca de ti': 'About you',
  'Foto lista: guarda el perfil.': 'Photo ready: save your profile.', 'Perfil guardado.': 'Profile saved.', 'Guardado. Falta tu WhatsApp o ubicación.': 'Saved. Your WhatsApp or location is missing.',
  'Guardado. Para vender falta tu foto, WhatsApp o ubicación.': 'Saved. To sell you still need your photo, WhatsApp or location.', 'Tipo de cuenta: Vendedor': 'Account type: Seller', 'Tipo de cuenta: Cliente': 'Account type: Customer',
  '¿Quieres vender?': 'Want to sell?', 'Para pasar a vendedor necesitas foto, WhatsApp y ubicación en tu perfil.': 'To become a seller you need a photo, WhatsApp and location in your profile.', '＋ Quiero vender': '＋ I want to sell',
  'Completa tu perfil de vendedor para poder publicar.': 'Complete your seller profile to be able to publish.',
  // Vender
  'Mis publicaciones': 'My listings', 'Vender algo': 'Sell something', '¿Qué vendes?': 'What are you selling?', 'Precio': 'Price', 'Cantidad disponible': 'Quantity available', 'Ubicación (barrio, ciudad)': 'Location (neighborhood, city)',
  'Categoría': 'Category', 'Descripción': 'Description', 'Fotos (hasta 10)': 'Photos (up to 10)', 'Publicar': 'Publish', 'Borrar': 'Delete',
  'Detalles técnicos, una línea por dato:\nMarca: Samsung\nGarantía: 6 meses': 'Technical details, one line per item:\nBrand: Samsung\nWarranty: 6 months', 'Videos (YouTube o Vimeo), una URL por línea (máx. 5)': 'Videos (YouTube or Vimeo), one URL per line (max. 5)',
  'Primero agrega tu WhatsApp en el perfil para que los compradores te contacten.': 'First add your WhatsApp to your profile so buyers can contact you.', 'Máximo 10 fotos.': 'Maximum 10 photos.',
  'Videos: solo URLs https de YouTube o Vimeo (máx. 5).': 'Videos: only https URLs from YouTube or Vimeo (max. 5).', 'Enviado. Aparecerá en la tienda cuando el administrador lo apruebe.': 'Submitted. It will appear in the store once the administrator approves it.',
  'En revisión': 'Under review', 'Publicado': 'Published', 'Rechazado': 'Rejected', '¿Eliminar?': 'Delete?',
  // Difusión
  '📣 Difusión': '📣 Broadcast', '📥 Bandeja': '📥 Inbox', '📄 Mi hoja de vida': '📄 My résumé', 'Aquí solo se publican hojas de vida. Llegan a la bandeja privada de todos los usuarios y cada uno decide si te recomienda.': 'Only résumés are published here. They reach every user\'s private inbox and each person decides whether to recommend you.',
  'Comentario opcional (máx. 140) 😊': 'Optional comment (max. 140) 😊', '✅ Ya la recomendaste': '✅ You already recommended it', 'Quitar recomendación': 'Remove recommendation', '👍 Recomendar': '👍 Recommend', 'Descartar': 'Dismiss',
  'No hay hojas de vida nuevas por ahora.': 'No new résumés for now.', '⏳ En revisión': '⏳ Under review', '✅ Difundida': '✅ Broadcast', '❌ Rechazada': '❌ Rejected', 'Aún no has difundido tu hoja de vida.': 'You have not broadcast your résumé yet.',
  'Publicar mi hoja de vida': 'Publish my résumé', 'Una frase con emoji: Contador con 5 años de experiencia 💼': 'A phrase with an emoji: Accountant with 5 years of experience 💼', 'Resumen: estudios, experiencia, habilidades…': 'Summary: education, experience, skills…',
  'Contacto opcional (WhatsApp o correo)': 'Optional contact (WhatsApp or email)', 'Frase que te describe': 'A phrase that describes you', 'Hoja de vida como imagen (1 a 5 páginas: foto o escaneo)': 'Résumé as an image (1 to 5 pages: photo or scan)',
  'Publicar y difundir': 'Publish and broadcast', 'Sube de 1 a 5 imágenes de tu hoja de vida.': 'Upload 1 to 5 images of your résumé.', 'Enviada. Se difundirá cuando el administrador la apruebe (o al instante si no pide revisión).': 'Sent. It will be broadcast once the administrator approves it (or instantly if no review is required).',
  '¿Eliminar esta hoja de vida?': 'Delete this résumé?',
  // Errores del servidor (SQL) y de imágenes
  'Contenido no permitido': 'Content not allowed', 'no autorizado': 'not authorized', 'rechazado': 'rejected', 'Comentario no permitido': 'Comment not allowed', 'Hoja de vida no disponible': 'Résumé not available', 'Imagen no permitida': 'Image not allowed',
  'Completa tu perfil para difundir tu hoja de vida': 'Complete your profile to broadcast your résumé', 'Solo puedes difundir tu hoja de vida una vez por semana': 'You can only broadcast your résumé once a week', 'Sube al menos una imagen de tu hoja de vida': 'Upload at least one image of your résumé',
  'Video no permitido (solo YouTube o Vimeo)': 'Video not allowed (YouTube or Vimeo only)', 'Solo vendedores con perfil completo pueden publicar': 'Only sellers with a complete profile can publish', 'Para vender completa tu foto, WhatsApp y ubicación': 'To sell, complete your photo, WhatsApp and location',
  'cuenta no disponible': 'account not available', 'Cloudinary no configurado': 'Cloudinary is not configured',
  'Se enviaron demasiados correos seguidos. Espera unos minutos y vuelve a intentar.': 'Too many emails were sent in a row. Wait a few minutes and try again.',
  'Falta resolver el captcha. Recarga la página e inténtalo de nuevo.': 'Please solve the captcha. Reload the page and try again.',
  'Imagen rechazada: pesa más de 5 MB': 'Image rejected: larger than 5 MB', 'Imagen rechazada: no es un JPG, PNG o WebP real': 'Image rejected: not a real JPG, PNG or WebP', 'Imagen rechazada: tiene datos ocultos al final del archivo': 'Image rejected: hidden data at the end of the file',
  'Imagen rechazada: contiene código sospechoso': 'Image rejected: contains suspicious code', 'Imagen rechazada: está dañada': 'Image rejected: it is damaged', 'Imagen rechazada: dimensiones excesivas': 'Image rejected: dimensions too large',
  'Imagen rechazada: no se pudo procesar': 'Image rejected: could not be processed', 'Imagen rechazada: no se pudo analizar': 'Image rejected: could not be analyzed',
  'Cloudinary: sin conexión o un bloqueador impidió la solicitud a api.cloudinary.com.': 'Cloudinary: no connection, or a blocker stopped the request to api.cloudinary.com.',
};

// ---------- Frases con datos variables (regex → función) ----------
const T = s => tr(s);
Object.assign(D, {
  'Usuario': 'Username', 'Contraseña': 'Password', 'Confirmar contraseña': 'Confirm password', 'Tipo de cuenta': 'Account type',
  'Ejemplo: maria_perez88': 'Example: maria_perez88', 'Usuario (o correo antiguo). Ejemplo: maria_perez88': 'Username (or old email). Example: maria_perez88',
  'Repite la contraseña': 'Repeat the password', 'Contraseña (mín. 8)': 'Password (min. 8)',
  'Usuario: de 3 a 20 caracteres (letras, números, punto, guion o guion bajo). Sin espacios ni tildes.': 'Username: 3 to 20 characters (letters, numbers, dot, hyphen or underscore). No spaces or accents.',
  '¿Olvidaste tu contraseña? Usa tu código de recuperación': 'Forgot your password? Use your recovery code',
  'Crea tu cuenta con usuario y contraseña. Al final recibes un código de recuperación para guardar: con él recuperas tu cuenta si olvidas la contraseña (sin depender del correo).': 'Create your account with a username and password. At the end you get a recovery code to keep: with it you can recover your account if you forget your password (no email needed).',
  'Usuario no válido: de 3 a 20 caracteres con letras, números, punto, guion o guion bajo. Sin espacios ni tildes. Ejemplo: maria_perez88': 'Invalid username: 3 to 20 characters with letters, numbers, dot, hyphen or underscore. No spaces or accents. Example: maria_perez88',
  'La contraseña debe tener al menos 8 caracteres.': 'The password must have at least 8 characters.', 'Las contraseñas no coinciden.': 'The passwords do not match.',
  'Escribe tu usuario y tu contraseña.': 'Enter your username and password.', 'Usuario o contraseña incorrectos.': 'Incorrect username or password.',
  'Cuenta creada. Entra con tu usuario y contraseña.': 'Account created. Sign in with your username and password.',
  '¡Cuenta creada!': 'Account created!', 'Código nuevo': 'New code', 'Contraseña cambiada': 'Password changed',
  'Este es tu código de recuperación. Se muestra una sola vez: guárdalo ahora (cópialo, descárgalo o anótalo).': 'This is your recovery code. It is shown only once: save it now (copy it, download it or write it down).',
  '📋 Copiar código': '📋 Copy code', '⬇️ Descargar .txt': '⬇️ Download .txt', 'Código copiado.': 'Code copied.', 'Selecciona y copia el código manualmente.': 'Select and copy the code manually.',
  'Sin este código no podrás recuperar tu cuenta si olvidas la contraseña. Nadie del equipo te lo puede mostrar de nuevo, solo generar uno nuevo desde tu perfil.': 'Without this code you cannot recover your account if you forget your password. Nobody on the team can show it again; you can only generate a new one from your profile.',
  'Ya guardé mi código de recuperación': 'I have saved my recovery code', 'Continuar': 'Continue',
  'Recuperar mi cuenta': 'Recover my account', 'Cambiar contraseña': 'Change password', '← Volver': '← Back', '← Volver al perfil': '← Back to profile',
  'Escribe tu usuario y el código de recuperación que guardaste al crear la cuenta. Después elige una contraseña nueva. Recibirás un código nuevo y el anterior dejará de servir.': 'Enter your username and the recovery code you saved when you created the account. Then choose a new password. You will get a new code and the old one will stop working.',
  'Código de recuperación': 'Recovery code', 'Contraseña nueva': 'New password', 'Confirmar contraseña nueva': 'Confirm new password',
  'Contraseña nueva (mín. 8)': 'New password (min. 8)', 'Repite la contraseña nueva': 'Repeat the new password',
  'Contraseña cambiada. Entra con la nueva.': 'Password changed. Sign in with the new one.',
  '🔑 Código de recuperación': '🔑 Recovery code', 'Generar código nuevo': 'Generate new code', 'Tu contraseña actual': 'Your current password', 'Contraseña actual': 'Current password',
  'Por seguridad nunca se vuelve a mostrar el código anterior. Si lo perdiste, genera uno nuevo: el anterior dejará de servir.': 'For security the old code is never shown again. If you lost it, generate a new one: the old one will stop working.',
  'Sin conexión con el servidor. Inténtalo de nuevo.': 'No connection to the server. Please try again.',
  'La función de cuentas no está desplegada en Netlify. Despliega con Git o Netlify CLI (ver TRASPASO v10).': 'The accounts function is not deployed on Netlify. Deploy with Git or the Netlify CLI (see TRASPASO v10).',
  'Ese nombre de usuario ya está en uso. Elige otro.': 'That username is already taken. Choose another.',
  'Ese nombre de usuario no está disponible. Elige otro.': 'That username is not available. Choose another.',
  'Ese nombre de usuario no está permitido. Elige otro.': 'That username is not allowed. Choose another.',
  'Usuario o código de recuperación incorrecto.': 'Incorrect username or recovery code.',
  'Demasiados intentos fallidos. Espera 15 minutos e inténtalo de nuevo.': 'Too many failed attempts. Wait 15 minutes and try again.',
  'La contraseña es demasiado larga (máximo 72 caracteres).': 'The password is too long (maximum 72 characters).',
  'Tu sesión venció. Vuelve a entrar.': 'Your session expired. Sign in again.', 'La contraseña no es correcta.': 'The password is not correct.',
  'Captcha inválido. Recarga la página e inténtalo de nuevo.': 'Invalid captcha. Reload the page and try again.',
});

const P = [
  [/^Usuario: (.+)$/, (_, a) => 'Username: ' + a],
  [/^Te faltan (\$[\d.,]+) para envío gratis$/, (_, a) => `${a} to go for free shipping`],
  [/^Envío a domicilio: (\$[\d.,]+)(?: \(gratis desde (\$[\d.,]+)\))?$/, (_, a, b) => `Home delivery: ${a}` + (b ? ` (free from ${b})` : '')],
  [/^Ejecuta el SQL v7 en Supabase: (.*)$/, (_, a) => 'Run the v7 SQL in Supabase: ' + a],
  [/^Subtotal: (.+)$/, (_, a) => `Subtotal: ${a}`],
  [/^Confirmar pedido · (\$[\d.,]+)(?: \(incluye envío (\$[\d.,]+)\))?$/, (_, a, b) => `Confirm order · ${a}` + (b ? ` (includes shipping ${b})` : '')],
  [/^No se pudo crear el pedido: (.+)$/, (_, a) => 'The order could not be created: ' + T(a)],
  [/^Estado: (.+)$/, (_, a) => 'Status: ' + T(a)],
  [/^Total (\$[\d.,]+) · Cuenta (.+)$/, (_, a, b) => `Total ${a} · Account ${b}`],
  [/^Publicado por (.+)$/, (_, a) => 'Posted by ' + a],
  [/^🚨 ALERTA: este perfil fue reportado y confirmado como estafador por el administrador\. ?(.*)$/, (_, a) => '🚨 WARNING: this profile was reported and confirmed as a scammer by the administrator. ' + T(a)],
  [/^🚨 Alerta de seguridad: (\d+) perfil\(es\) confirmado\(s\) como estafador\(es\)\. ?$/, (_, n) => `🚨 Security alert: ${n} profile(s) confirmed as scammer(s). `],
  [/^Enviamos un código a (.+)\. Escríbelo para activar tu cuenta\.$/, (_, a) => `We sent a code to ${a}. Enter it to activate your account.`],
  [/^(¡Cuenta verificada! )?Crea tu perfil de (vendedor|cliente): completa nombre, WhatsApp y ubicación( y sube tu foto)?\.$/, (_, v, r, f) => (v ? 'Account verified! ' : '') + `Create your ${r === 'vendedor' ? 'seller' : 'customer'} profile: complete your name, WhatsApp and location` + (f ? ' and upload your photo' : '') + '.'],
  [/^Reportando a: (.*)$/, (_, a) => 'Reporting: ' + a],
  [/^📣 Difusión( \(\d+\))?$/, (_, n) => '📣 Broadcast' + (n || '')],
  [/^(\d+) recomendación\(es\)$/, (_, n) => `${n} recommendation(s)`],
  [/^👍 (\d+) recomendación\(es\)$/, (_, n) => `👍 ${n} recommendation(s)`],
  [/^Imagen verificada y limpia \((\d+×\d+)\)$/, (_, a) => `Image verified and clean (${a})`],
  [/^(.+): (Imagen (?:rechazada|verificada)[^]*)$/, (_, f, a) => `${f}: ${T(a)}`],
  [/^No pudimos enviar el correo con el código\..*?(\(.*\))?$/, (_, d) => 'We could not send the email with the code. Wait a few minutes and try again, or contact the store.' + (d ? ' ' + d : '')],
  [/^El registro de nuevos usuarios no está disponible por ahora\.(?: (\(.*\)))?$/, (_, d) => 'New sign-ups are not available right now.' + (d ? ' ' + d : '')],
  [/^No se pudo crear la cuenta\. Inténtalo de nuevo más tarde\.(?: (\(.*\)))?$/, (_, d) => 'The account could not be created. Please try again later.' + (d ? ' ' + d : '')],
  [/^Cloudinary: el preset está en modo Signed\..*$/, () => 'Cloudinary: the upload preset is in Signed mode. Set it to Unsigned.'],
  [/^Cloudinary: el Cloud Name parece incorrecto\..*$/, () => 'Cloudinary: the Cloud Name looks incorrect.'],
  [/^Cloudinary: no existe ese Upload Preset\..*$/, () => 'Cloudinary: that upload preset does not exist.'],
];

// ---------- v13: mensajes del servidor, cupones y edición de publicaciones ----------
Object.assign(D, {
  "Acción inválida.": "Invalid action.",
  "Alcanzaste el máximo de denuncias de hoy.": "You have reached today's limit of reports.",
  "Alcanzaste el máximo de difusiones de hoy.": "You have reached today's limit of broadcasts.",
  "Alcanzaste el máximo de publicaciones de hoy.": "You have reached today's limit of listings.",
  "Banco inválido.": "Invalid bank.",
  "Cantidad inválida.": "Invalid quantity.",
  "Carrito inválido.": "Invalid cart.",
  "Completa tu perfil (nombre, WhatsApp y ubicación) para difundir tu hoja de vida.": "Complete your profile (name, WhatsApp and location) to broadcast your résumé.",
  "Completa tu perfil de vendedor (foto, WhatsApp y ubicación) para publicar.": "Complete your seller profile (photo, WhatsApp and location) to publish.",
  "Correo inválido.": "Invalid email.",
  "Cupón inválido, vencido o no aplica a este pedido.": "Invalid or expired coupon, or it does not apply to this order.",
  "Cupón inválido o vencido.": "Invalid or expired coupon.",
  "Demasiadas consultas. Inténtalo en unos minutos.": "Too many lookups. Try again in a few minutes.",
  "Demasiados intentos. Inténtalo en unos minutos.": "Too many attempts. Try again in a few minutes.",
  "Demasiados mensajes seguidos. Espera un rato.": "Too many messages in a row. Please wait a while.",
  "Describe lo ocurrido (mínimo 10 caracteres).": "Describe what happened (at least 10 characters).",
  "El comentario contiene palabras no permitidas.": "The comment contains words that are not allowed.",
  "El comprobante debe subirse desde la tienda.": "The receipt must be uploaded from the store.",
  "El contenido contiene palabras no permitidas.": "The content contains words that are not allowed.",
  "El mensaje contiene palabras no permitidas.": "The message contains words that are not allowed.",
  "El nombre del producto es muy corto.": "The product name is too short.",
  "El nombre público debe tener al menos 2 caracteres.": "The public name must be at least 2 characters long.",
  "El pedido no existe.": "The order does not exist.",
  "El perfil contiene palabras no permitidas.": "The profile contains words that are not allowed.",
  "El perfil denunciado no existe.": "The reported profile does not exist.",
  "Escribe la dirección de entrega.": "Enter the delivery address.",
  "Escribe un mensaje.": "Write a message.",
  "Estado inválido.": "Invalid status.",
  "Inicia sesión primero.": "Please sign in first.",
  "La foto debe subirse desde la tienda.": "The photo must be uploaded from the store.",
  "La frase que te describe es muy corta (mínimo 5 caracteres).": "The phrase describing you is too short (at least 5 characters).",
  "La hoja de vida no está disponible.": "The résumé is not available.",
  "La publicación contiene palabras no permitidas.": "The listing contains words that are not allowed.",
  "Las fotos deben subirse desde la tienda.": "Photos must be uploaded from the store.",
  "Las imágenes deben subirse desde la tienda.": "Images must be uploaded from the store.",
  "Las pruebas deben subirse desde la tienda.": "Evidence must be uploaded from the store.",
  "Máximo 5 imágenes de prueba.": "Maximum 5 evidence images.",
  "No autorizado.": "Not authorized.",
  "No encontramos tu perfil.": "We could not find your profile.",
  "No hay stock suficiente para reactivar este pedido.": "There is not enough stock to reactivate this order.",
  "No puedes denunciarte a ti mismo.": "You cannot report yourself.",
  "No puedes reaccionar a tu propia hoja de vida.": "You cannot react to your own résumé.",
  "No se pudo generar el código del pedido. Inténtalo de nuevo.": "The order code could not be generated. Please try again.",
  "Nombre inválido.": "Invalid name.",
  "Número de cuenta inválido.": "Invalid account number.",
  "Precio inválido.": "Invalid price.",
  "Publicación no encontrada.": "Listing not found.",
  "Solicitud rechazada.": "Request rejected.",
  "Teléfono inválido.": "Invalid phone number.",
  "Tienes demasiadas publicaciones pendientes de revisión.": "You have too many listings pending review.",
  "Tipo de cuenta inválido.": "Invalid account type.",
  "Tipo de entrega inválido.": "Invalid delivery type.",
  "Titular inválido.": "Invalid account holder.",
  "Tu cuenta está bloqueada.": "Your account is blocked.",
  "Tu cuenta no puede enviar denuncias.": "Your account cannot submit reports.",
  "Tu cuenta no puede hacer esto.": "Your account cannot do this.",
  "Un producto del carrito ya no está disponible.": "A product in your cart is no longer available.",
  "WhatsApp inválido: usa solo números, + y guiones.": "Invalid WhatsApp number: use only digits, + and dashes.",
  "Ya tienes pedidos pendientes de validar. Espera a que se confirmen antes de crear otro.": "You already have orders pending validation. Wait for them to be confirmed before placing another.",
  "Cupón (opcional)": "Coupon (optional)",
  "Código de cupón": "Coupon code",
  "Aplicar": "Apply",
  "Editar precio/stock": "Edit price/stock",
  "Datos personales eliminados (pedido cerrado hace más de 90 días)": "Personal data deleted (order closed more than 90 days ago)"
});
P.push(
  [/^Stock insuficiente de: (.+)$/, (_, a) => 'Not enough stock of: ' + a],
  [/^Este cupón aplica en compras desde (\$[\d.,]+)$/, (_, a) => `This coupon applies to purchases from ${a}`],
  [/^✅ Cupón aplicado: −(.+)$/, (_, a) => `✅ Coupon applied: −${a}`],
);

// ---------- v14: chat, stickers, chats privados ----------
Object.assign(D, {
  "💬 Chat de la comunidad": "💬 Community chat",
  "🌐 Público": "🌐 Public",
  "🔒 Privados": "🔒 Private",
  "🎭 Stickers": "🎭 Stickers",
  "Inicia sesión o crea tu cuenta para chatear con la comunidad.": "Sign in or create your account to chat with the community.",
  "Entrar / Crear cuenta": "Sign in / Create account",
  "Escribe un mensaje…": "Write a message…",
  "Mensaje": "Message",
  "Aún no hay mensajes. ¡Escribe el primero!": "No messages yet. Write the first one!",
  "⭐ Guardar sticker": "⭐ Save sticker",
  "✅ Guardado": "✅ Saved",
  "💬 Chat privado": "💬 Private chat",
  "¿Borrar este mensaje?": "Delete this message?",
  "Subiendo foto…": "Uploading photo…",
  "Subiendo sticker…": "Uploading sticker…",
  "Cargando…": "Loading…",
  "Aún no tienes stickers. Súbelos en la pestaña 🎭 Stickers o guarda los de otros con ⭐.": "You have no stickers yet. Upload them in the 🎭 Stickers tab or save other people's with ⭐.",
  "Sé respetuoso. No compartas contraseñas ni hagas pagos fuera de la plataforma. No se permiten enlaces. Los mensajes del chat público se borran a los 60 días.": "Be respectful. Do not share passwords or pay outside the platform. Links are not allowed. Public chat messages are deleted after 60 days.",
  "Sé respetuoso. No compartas contraseñas ni hagas pagos fuera de la plataforma. No se permiten enlaces.": "Be respectful. Do not share passwords or pay outside the platform. Links are not allowed.",
  "Aquí hablas en privado solo con quien acepta. Para empezar, toca «💬 Chat privado» junto a un mensaje del chat público.": "Here you talk privately only with people who accept. To start, tap “💬 Private chat” next to a message in the public chat.",
  "Todavía no tienes chats privados.": "You have no private chats yet.",
  "Chat abierto": "Chat open",
  "Esperando que acepte…": "Waiting for them to accept…",
  "Quiere chatear contigo en privado": "Wants to chat with you privately",
  "Abrir": "Open",
  "Cancelar": "Cancel",
  "Aceptar": "Accept",
  "Rechazar": "Decline",
  "Chat privado abierto.": "Private chat opened.",
  "Solicitud enviada. Cuando la persona acepte, se abrirá el chat privado.": "Request sent. When the person accepts, the private chat will open.",
  "Cerrar chat": "Close chat",
  "¿Cerrar este chat privado? Para volver a hablar, la otra persona tendría que aceptar de nuevo.": "Close this private chat? To talk again, the other person would have to accept again.",
  "Mi avatar": "My avatar",
  "Emoji de avatar": "Avatar emoji",
  "Guardar avatar": "Save avatar",
  "Avatar guardado.": "Avatar saved.",
  "Mis stickers": "My stickers",
  "Sticker guardado.": "Sticker saved.",
  "Se muestra tu foto de perfil. El emoji se usa si no tienes foto.": "Your profile photo is shown. The emoji is used if you have no photo.",
  "No tienes foto de perfil: se muestra tu emoji. Puedes subir una foto en «Mi perfil».": "You have no profile photo: your emoji is shown. You can upload a photo in “My profile”.",
  "Sube tus stickers (PNG o WebP con fondo transparente se ven mejor; hasta 60). Los usas en el chat público y en los privados, y puedes guardar los de otras personas con ⭐.": "Upload your stickers (PNG or WebP with a transparent background look best; up to 60). Use them in public and private chats, and save other people's with ⭐.",
  "＋ Subir sticker": "＋ Upload sticker",
  "Todavía no tienes stickers.": "You have no stickers yet.",
  "El chat aún no está activado en la base de datos: ejecuta el SQL más reciente desde el CMS.": "Chat is not enabled in the database yet: run the latest SQL from the CMS.",
  "Tu sesión venció. Cierra sesión y vuelve a entrar.": "Your session expired. Sign out and sign in again.",
  "No se pudo completar la acción.": "The action could not be completed.",
  "El chat está desactivado por el administrador.": "Chat has been turned off by the administrator.",
  "Tipo de mensaje inválido.": "Invalid message type.",
  "La imagen debe subirse desde la tienda.": "The image must be uploaded from the store.",
  "Por seguridad no se permiten enlaces en el chat.": "For safety, links are not allowed in chat.",
  "Más despacio: espera un par de segundos.": "Slow down: wait a couple of seconds.",
  "Demasiados mensajes seguidos. Espera un momento.": "Too many messages in a row. Wait a moment.",
  "Alcanzaste el límite de fotos y stickers por hora.": "You reached the hourly limit of photos and stickers.",
  "Mensaje no encontrado.": "Message not found.",
  "Máximo 60 stickers guardados.": "Maximum 60 saved stickers.",
  "Elige un emoji.": "Choose an emoji.",
  "No puedes abrir un chat contigo mismo.": "You cannot open a chat with yourself.",
  "Esa persona no está disponible.": "That person is not available.",
  "Alcanzaste el máximo de solicitudes de chat privado de hoy.": "You reached today's limit of private chat requests.",
  "Esa persona no quiere un chat privado contigo.": "That person does not want a private chat with you.",
  "Chat no encontrado.": "Chat not found.",
  "No puedes responder esta solicitud.": "You cannot answer this request.",
  "Este chat privado no está abierto.": "This private chat is not open.",
  "Este chat privado no está disponible.": "This private chat is not available."
});
P.push([/^💬 Chat \((\d+)\)$/, (_, n) => `💬 Chat (${n})`]);

function tr(src) {
  const lead = src.match(/^\s*/)[0], tail = src.match(/\s*$/)[0], core = src.trim();
  if (!core) return src;
  const wrap = o => lead + o + tail;
  if (Object.hasOwn(D, core)) return wrap(D[core]);
  for (const [re, fn] of P) { const m = core.match(re); if (m && fn) return wrap(fn(...m)); }
  if (core.includes(' · ')) { // "⏳ En revisión · 12/5/2026 · 3 recomendación(es)", "Ana · 5 estrellas"…
    const parts = core.split(' · '); let hit = false;
    const out = parts.map(p => { const t = tr(p.trim()); if (t !== p.trim()) hit = true; return t; });
    if (hit) return wrap(out.join(' · '));
  }
  const nl = core.match(/[^.!?]+[.!?]*\s*/g) || []; // varias frases en un mismo texto
  if (nl.length > 1) { let hit = false; const out = nl.map(p => { const q = p.trim(), t = tr(q); if (t !== q) hit = true; return t; }); if (hit) return wrap(out.join(' ')); }
  return src;
}

// ---------- Aplicación al DOM ----------
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'TITLE', 'NOSCRIPT']);
const txt = new WeakMap(), atr = new WeakMap(), ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
function node(n) {
  if (n.nodeType === 3) {
    if (SKIP.has(n.parentNode?.nodeName) || n.parentNode?.closest?.('[data-no-i18n]')) return;
    let r = txt.get(n); if (!r || r.out !== n.data) { r = { src: n.data, out: n.data }; txt.set(n, r); }
    const o = LANG === 'en' ? tr(r.src) : r.src; if (o !== n.data) { n.data = o; } r.out = o;
  } else if (n.nodeType === 1) {
    if (SKIP.has(n.nodeName) || n.closest?.('[data-no-i18n]')) return;
    for (const a of ATTRS) if (n.hasAttribute(a)) {
      let m = atr.get(n); if (!m) atr.set(n, m = {});
      const cur = n.getAttribute(a); let r = m[a]; if (!r || r.out !== cur) { r = m[a] = { src: cur, out: cur }; }
      const o = LANG === 'en' ? tr(r.src) : r.src; if (o !== cur) n.setAttribute(a, o); r.out = o;
    }
    n.childNodes.forEach(node);
  }
}
let busy = false;
const mo = new MutationObserver(list => {
  if (busy) return; busy = true;
  try { for (const m of list) { if (m.type === 'characterData') node(m.target); else if (m.type === 'attributes') node(m.target); else m.addedNodes.forEach(node); } }
  finally { busy = false; mo.takeRecords(); }
});
const apply = () => { document.documentElement.lang = LANG; busy = true; try { node(document.body); } finally { busy = false; mo.takeRecords(); } };
export function setLang(l) {
  LANG = l === 'en' ? 'en' : 'es'; try { localStorage.setItem(KEY, LANG); } catch { /* sin almacenamiento */ }
  apply(); paintBtn(); document.dispatchEvent(new CustomEvent('lm:lang', { detail: LANG }));
}
function paintBtn() { const b = document.getElementById('langBtn'); if (b) { b.textContent = LANG === 'en' ? '🌐 Español' : '🌐 English'; b.setAttribute('aria-label', LANG === 'en' ? 'Cambiar a español' : 'Switch to English'); b.setAttribute('data-no-i18n', ''); } }
function start() {
  const b = document.getElementById('langBtn'); if (b) b.onclick = () => setLang(LANG === 'en' ? 'es' : 'en');
  paintBtn(); apply();
  mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
