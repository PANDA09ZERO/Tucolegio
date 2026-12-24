-- Contenido de los documentos cuando el servidor no tiene disco propio (Vercel).
BEGIN;
CREATE TABLE documentos_archivos (
    documento_id INTEGER PRIMARY KEY,
    contenido BYTEA NOT NULL,
    FOREIGN KEY (documento_id) REFERENCES documentos(id) ON DELETE CASCADE
);
ALTER TABLE documentos_archivos ENABLE ROW LEVEL SECURITY;
COMMIT;
