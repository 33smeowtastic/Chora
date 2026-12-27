CREATE TABLE IF NOT EXISTS attempts (
  ordinal INTEGER PRIMARY KEY,
  nonce TEXT NOT NULL UNIQUE CHECK(length(nonce) = 32 AND nonce NOT GLOB '*[^0-9a-f]*')
) STRICT;
