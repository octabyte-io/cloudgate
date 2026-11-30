import {
  hasGeneratedHostShape,
  isGeneratedHost,
} from '../../src/domains/generated-host';

describe('isGeneratedHost', () => {
  it('reads a host made for the appName on that address as generated', () => {
    expect(
      isGeneratedHost(
        'web-3fa9c1-203-0-113-10.sslip.io',
        'web',
        '203-0-113-10',
      ),
    ).toBe(true);
  });

  it('reads a host on another address as not generated when the address is named', () => {
    expect(
      isGeneratedHost(
        'web-3fa9c1-198-51-100-7.sslip.io',
        'web',
        '203-0-113-10',
      ),
    ).toBe(false);
  });

  it('reads a host on any address as generated when no address is named', () => {
    expect(isGeneratedHost('web-3fa9c1-198-51-100-7.sslip.io', 'web')).toBe(
      true,
    );
    expect(isGeneratedHost('web-3fa9c1.sslip.io', 'web')).toBe(true);
  });

  it('reads an sslip.io host typed in, and a domain of their own, as not generated', () => {
    expect(isGeneratedHost('shop.sslip.io', 'web')).toBe(false);
    expect(isGeneratedHost('other-3fa9c1.sslip.io', 'web')).toBe(false);
    expect(isGeneratedHost('shop.example.com', 'web')).toBe(false);
  });
});

describe('hasGeneratedHostShape', () => {
  it('reads a generated host as one whatever name it was made from', () => {
    expect(hasGeneratedHostShape('web-3fa9c1-203-0-113-10.sslip.io')).toBe(
      true,
    );
    // A Template setup's, named after the Template and its compose service.
    expect(
      hasGeneratedHostShape('uptime-kuma-3fa9c1-203-0-113-10.sslip.io'),
    ).toBe(true);
    expect(hasGeneratedHostShape('ackee-3fa9c1.sslip.io')).toBe(true);
  });

  it('reads an sslip.io host typed in, and a domain of their own, as not generated', () => {
    expect(hasGeneratedHostShape('shop.sslip.io')).toBe(false);
    expect(hasGeneratedHostShape('shop.example.com')).toBe(false);
    expect(hasGeneratedHostShape('web-3fa9c1.example.com')).toBe(false);
  });
});
