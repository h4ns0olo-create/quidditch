# 🦉 La Lechucería

Una página para mandarse lechuzas (cartas con regalo y canción), leer el **Correo del día** y tener tu propio **buzón**.

- **La página** está en Netlify (gratis, es solo una página: no gasta horas de Render).
- **Los datos** (cuentas, fotos, cartas) están en Supabase.

Esta carpeta se llama `baile` por historia: no hace falta tocarla.

---

## 📁 Qué hay en esta carpeta

| Archivo | Para qué sirve |
|---|---|
| `index.html` | La página entera |
| `regalos.js` | Los regalos (nombre, frase bonita y dibujo) |
| `config.js` | La dirección y la clave **pública** de Supabase |
| `supabase.sql` | La base de datos. Se pega en Supabase y se pulsa **Run** |
| `netlify.toml` | Le dice a Netlify qué carpeta publicar |

---

## 🧙 Cómo se usa

**Las 4 pestañas de abajo:**
- **📜 Correo del día.** Las lechuzas que **se abrieron hoy** (hora Argentina), las tuyas y las de los demás. De los demás solo salen las de quienes tienen el buzón público. A medianoche se vacía, pero las cartas siguen en cada buzón.
- **🦉 Enviar.** Están todas las personas del castillo, con buscador y filtro por casa. Si tocas a alguien, ves su buzón. Si tocas la lechucita dorada, le escribes directamente.
- **📬 Mi buzón.** Tu perfil y tus cartas. Las nuevas llegan **selladas**, en un sobre del color del papel. El circulito rojo dice cuántas tienes sin abrir.
- **⚙️ Ajustes.** Vista previa de tu buzón, tu lechuza, buzón público o privado, persona especial, lechuzas bloqueadas, cambiar PIN y cerrar sesión.

**Más cosas:**
- **Las cartas abiertas son una hojita rayada** (del color que eligió quien escribe), con cada letra sobre su línea, el regalo como estampilla (tócala para verlo en grande) y la firma de quien la manda.
- **Regalo propio:** además de los regalos de la lista, puedes mandar el tuyo: escribes qué es y subes su foto.
- **Las cartas** pueden llevar regalo y canción (YouTube desde el minuto que elijas, o Spotify). Se pueden mandar **con tu nombre o anónimas**. Cada persona puede mandar hasta 20 al día.
- **Responder una carta.** Quien la recibió puede escribir algo (por ejemplo "¡Gracias! ❤️"): sale arriba con su foto y su nombre, y la carta citada debajo, como citar un tweet. Se ve en su buzón y en el Correo del día. Se puede editar o quitar.
- **Reacciones con emoji.** Hay 7 rápidos y un botón ＋ para elegir cualquier emoji del teclado. Se quedan para siempre y no avisan. Tocándolas ves quién reaccionó y con qué.
- **Fotos.** Una de perfil (en un circulito) y, si quieres, dos más que salen como fotos instantáneas (si no subes fotos extra, no sale ninguna). Al subirlas se ajustan con el dedo, y se pueden reajustar después en *Editar perfil*.
- **Cumpleaños** (opcional, sin el año). Ese día sale un pastelito en el buzón, en la lista de Enviar y arriba del Correo del día, para que todos le escriban.
- **Tu sello.** En Ajustes eliges el dibujo y el color de la cera que cierra tus cartas. Las anónimas salen siempre con el sello de siempre.
- **Invitar a alguien.** En Ajustes hay un link tuyo: quien lo abre ve un sobre con tu nombre que se abre y le invita a crear su perfil.
- **Temporadas.** Lo que cae del cielo cambia solo: nieve en diciembre, corazones en febrero, hojas y calabazas en octubre, y plumas el resto del año.
- **⭐ Persona especial.** Es tu persona favorita del castillo: se pide desde su buzón y la otra persona acepta.
- **🪄 Finite Incantatem.** Para dejar de ser persona especial tienen que firmar las dos personas. La estrella vuelve al cielo de Hogwarts.
- **🚫 Bloquear** (con los tres puntitos ⋯ del buzón de alguien). Esa persona ya no puede mandarte lechuzas ni reaccionar a tus cartas, pero sí puede ver tu buzón. No se le avisa.

---

## 🔑 Administración

Entra a la página con **`#admin`** al final de la dirección (por ejemplo `https://la-lechuceria.netlify.app/#admin`) y pon tu clave de administración.

Desde ahí puedes:
- **Poner un anuncio del castillo.** Sale arriba del Correo del día para todos, hasta que lo quites. Si no hay anuncio, no sale nada.
- **Cambiarle el PIN** a alguien que lo olvidó.
- **Borrar un perfil.** Nadie puede borrar el suyo solo: te lo tienen que pedir a ti.

**Para cambiar la clave de administración:** en Supabase → **SQL Editor** → New query, pega esta línea con tu clave nueva y pulsa **Run**:

```sql
update lech_config set valor = extensions.crypt('MI-CLAVE-NUEVA', extensions.gen_salt('bf')) where clave = 'admin';
```

---

## 🛠️ Si algún día hay que volver a crear la base de datos

1. Entra a **supabase.com** → tu proyecto → **SQL Editor** → **New query**.
2. Copia **todo** el archivo `supabase.sql` y pégalo.
3. **Solo la primera vez:** busca `CAMBIA-ESTA-CLAVE` y cámbiala por tu clave de administración.
4. Pulsa **Run**. Debe decir **Success**.

Se puede volver a ejecutar sin perder datos: actualiza las funciones y no cambia tu clave.
