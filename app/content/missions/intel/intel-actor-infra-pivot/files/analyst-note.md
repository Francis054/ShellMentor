# Analyst note: OkadaRAT detection logic (TLP:AMBER, fictional)

From: Volta Malware Lab reverse-engineering team
To: Sika Telecom threat intelligence

We reversed two OkadaRAT builds taken from compromised mobile money agent laptops. Use the
following when you hunt for more builds.

## 1. Config decoder stub

Every OkadaRAT build decodes its configuration with the same 13-byte loop:

    8A 04 0E    mov al, [esi+ecx]
    34 ??       xor al, KEY        <- KEY is a single byte that changes with every build
    88 04 0E    mov [esi+ecx], al
    46          inc esi
    3B F1       cmp esi, ecx
    72 F3       jb  (back to the start)

Write the KEY byte as a wildcard in your hex string.

## 2. Encoded beacon marker

Every build also carries the marker string `okada::beacon`, XOR-encoded with a single-byte key.
The key changes with every build and is **never zero**: live builds never contain the marker in
clear text.

Careful:
- Our own test files (and some public sandbox uploads) contain the stub together with the marker
  in **clear text**. They are not OkadaRAT and must not be counted.
- A copycat loader reuses the encoded marker but not the decoder stub.
- An older, unrelated tool contains a very similar decoder stub but no marker.

A file is OkadaRAT only if it has **both** the stub and the XOR-encoded (non-zero key) marker.

## 3. C2

The C2 URL is stored as a UTF-16LE (wide) string, `https://<domain>/gate`. Plain `strings`
only shows ASCII; ask it for 16-bit little-endian strings instead.

## 4. What we need from you

Pivot from the C2 domains of the real builds into the registration data and the TLS scan data,
and tell us how big the operator's infrastructure really is and where it is going next.
