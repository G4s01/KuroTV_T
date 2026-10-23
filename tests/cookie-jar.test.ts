import { describe, it } from 'node:test';
import assert from 'node:assert';
import { CookieJar } from '../src/services/scraper/cookie-jar';

describe('CookieJar', () => {
  it('should store and retrieve single cookie', () => {
    const jar = new CookieJar();
    jar.setCookie('session_id=abc123xyz; Path=/; Domain=animeworld.so', 'https://www.animeworld.so/');

    assert.strictEqual(jar.getCookie('session_id'), 'abc123xyz');
    assert.strictEqual(
      jar.getCookieString('https://www.animeworld.so/play/solo-leveling'),
      'session_id=abc123xyz'
    );
  });

  it('should handle array of cookies', () => {
    const jar = new CookieJar();
    jar.setCookie([
      'token=tok123; Path=/',
      'user=kuro; Path=/; Domain=.animeworld.so',
    ], 'https://www.animeworld.so');

    const cookieStr = jar.getCookieString('https://www.animeworld.so/');
    assert.ok(cookieStr.includes('token=tok123'));
    assert.ok(cookieStr.includes('user=kuro'));
  });

  it('should handle comma-separated Set-Cookie string with Expires dates containing commas', () => {
    const jar = new CookieJar();
    const rawHeader =
      'csrftoken=sec999; Expires=Wed, 21 Oct 2030 07:28:00 GMT; Path=/, aw_guest=1; Path=/';
    jar.setCookie(rawHeader, 'https://www.animeworld.so');

    assert.strictEqual(jar.getCookie('csrftoken'), 'sec999');
    assert.strictEqual(jar.getCookie('aw_guest'), '1');
  });

  it('should filter out expired cookies', () => {
    const jar = new CookieJar();
    // Cookie expired in the past
    jar.setCookie('expired_cookie=dead; Max-Age=-100; Path=/', 'https://www.animeworld.so');
    // Cookie valid in future
    jar.setCookie('valid_cookie=alive; Max-Age=3600; Path=/', 'https://www.animeworld.so');

    const cookieStr = jar.getCookieString('https://www.animeworld.so/');
    assert.ok(!cookieStr.includes('expired_cookie'));
    assert.ok(cookieStr.includes('valid_cookie=alive'));
  });

  it('should support JS challenge setCookiePair helper', () => {
    const jar = new CookieJar();
    jar.setCookiePair('SecurityToken', 'bypassTokenVal', 'www.animeworld.so', '/');

    assert.strictEqual(jar.getCookie('SecurityToken'), 'bypassTokenVal');
    assert.strictEqual(
      jar.getCookieString('https://www.animeworld.so/'),
      'SecurityToken=bypassTokenVal'
    );
  });

  it('should not leak cookies across different domains (e.g. animeworld to anilist)', () => {
    const jar = new CookieJar();
    jar.setCookie('session=awSecret123; Path=/; Domain=animeworld.so', 'https://www.animeworld.so');
    jar.setCookiePair('local=val123', 'val123'); // defaults to animeworld.so

    // Must match animeworld and subdomains
    assert.ok(jar.getCookieString('https://www.animeworld.so/').includes('session=awSecret123'));
    assert.ok(jar.getCookieString('https://content.animeworld.so/stream').includes('session=awSecret123'));

    // MUST NOT leak to external domains
    assert.strictEqual(jar.getCookieString('https://graphql.anilist.co/'), '');
    assert.strictEqual(jar.getCookieString('https://streamtape.com/'), '');
    assert.strictEqual(jar.getCookieString('https://notanimeworld.so/'), '');
  });

  it('should correctly split comma-separated cookies when Expires has no trailing semicolon', () => {
    const jar = new CookieJar();
    const raw = 'cookie1=val1; expires=Thu, 01 Jan 2035 00:00:00 GMT, cookie2=val2; path=/';
    jar.setCookie(raw, 'https://www.animeworld.so');

    assert.strictEqual(jar.getCookie('cookie1'), 'val1');
    assert.strictEqual(jar.getCookie('cookie2'), 'val2');
  });

  it('should clear all stored cookies', () => {
    const jar = new CookieJar();
    jar.setCookiePair('a', '1', 'animeworld.so');
    assert.strictEqual(jar.getCookie('a'), '1');

    jar.clear();
    assert.strictEqual(jar.getCookie('a'), undefined);
    assert.strictEqual(jar.getCookieString('https://www.animeworld.so/'), '');
  });
});
