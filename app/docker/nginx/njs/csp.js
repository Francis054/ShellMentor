// One fresh nonce per request, substituted into index.html (__CSP_NONCE__)
// and the Content-Security-Policy header. njs has Web Crypto (crypto.getRandomValues),
// not Node's crypto.randomBytes.
function nonce(r) {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString('base64');
}

export default { nonce };
