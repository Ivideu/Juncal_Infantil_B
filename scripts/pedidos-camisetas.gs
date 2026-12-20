/* Google Apps Script: recibe el pedido del formulario de camisetas y lo envía por email desde la cuenta del club.
   Se pega en script.google.com con la cuenta emtjfs@gmail.com y se publica como "Aplicación web" (ejecutar como: yo · acceso: cualquiera). */
var DESTINO = "emtjfs@gmail.com";

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (d._honey) return salida({ ok: true });                       // trampa anti-spam
    var filas = ["Camisetas", "Contacto", "Teléfono", "email", "Pago", "Comentarios"];
    var html = '<h2>Pedido de camisetas · Escuela Torrejón Juncal</h2><table cellpadding="8" style="border-collapse:collapse;font:15px Arial">';
    filas.forEach(function (k) {
      html += '<tr><td style="border:1px solid #ccd;background:#eef2fb"><b>' + esc(k) + '</b></td><td style="border:1px solid #ccd">' + esc(d[k] || "—").replace(/\n/g, "<br>") + '</td></tr>';
    });
    html += "</table>";
    MailApp.sendEmail({ to: DESTINO, replyTo: d.email || "", subject: d._subject || "Pedido camiseta Juncal", htmlBody: html, name: "Pedidos camisetas Juncal" });
    return salida({ ok: true });
  } catch (err) {
    return salida({ ok: false, error: String(err) });
  }
}
function salida(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
