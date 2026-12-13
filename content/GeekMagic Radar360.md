---
tags:
  - hardware
  - home-network
---

# GeekMagic Radar360

A 2.1" desktop display showing live ADS-B flight data and weather radar over Wi-Fi. The display works well, but its web interface often stops responding.

**Last updated**: 2026-12-13

## Device

|                       |                                                                                  |
| --------------------- | -------------------------------------------------------------------------------- |
| Maker                 | [GeekMagic](https://shop.geekmagic.cc/)                                          |
| Listing model         | RD03 ([AliExpress listing](https://www.aliexpress.com/item/1005013407945060.html)) |
| Model reported by API | `radar21en`                                                                      |
| Firmware              | 0.4.49 (the updater reported "Up to date")                                       |
| Chip                  | ESP32 family, exact variant not confirmed                                        |
| Default address       | `http://radar.local` (HTTP only, no HTTPS)                                       |

`GET /api/status` returns useful diagnostics as JSON, including firmware version, uptime, Wi-Fi signal, free memory and the last reset reason.

## Button controls

From GeekMagic's help text:

| Action                             | Result                                                                                    |
| ---------------------------------- | ----------------------------------------------------------------------------------------- |
| Short press in Flight view         | Selects the next aircraft                                                                 |
| Short press in Weather view        | Shows or hides the weather cards                                                          |
| Hold for 1.8 seconds               | Switches between Flight and Weather, and makes that the startup view                      |
| Hold for 0.6+ seconds at power-on  | Forces Wi-Fi setup mode                                                                   |

## Setup and official troubleshooting

Also from GeekMagic's help text:

- **Wi-Fi support**: 2.4 GHz with WPA or WPA2 only. 5 GHz and WPA3-only networks won't work.
- **Setup mode**: hold the button while powering on, join the Radar hotspot, then open `http://192.168.4.1`.
- **Finding the IP address**: it's shown on the screen during startup.
- **Flickering or repeated restarts**: blamed on unstable power. Use a stable 5 V supply and a short, good-quality USB cable, and don't update the firmware until it's fixed.
- **Blank map**: check the map provider and API key, save, then allow time for the first download.
- **Restart after saving**: expected when changing the Wi-Fi or hostname settings.

It doesn't mention the connection limit described below.

## Problem 1: the web interface rejects connections

The device only accepts a few connections at once, apparently about five. Idle connections count towards the limit, and once it is reached new ones are dropped immediately, even by IP address.

What I tested:

- Closing the connection after each request: 60 out of 60 page loads worked.
- Holding three idle connections open, with a browser holding two more: all 15 further attempts failed over about a minute.
- Releasing those three: the next attempt worked.

Browsers keep connections open in the background, and one still held two a few seconds after its tab was closed. A tab or two on a laptop or phone could therefore be enough to lock everyone out.

This is the likely cause of the everyday failures, but I haven't yet caught it happening in normal use.

### Workaround

1. Close every Radar360 tab on all devices.
2. Quit the browser fully, then open a single tab using the IP address.
3. If that fails, restart the Radar360 to clear its connections.

The proper fix would be for the firmware to close idle connections. Not yet reported to [GeekMagic support](https://shop.geekmagic.cc/pages/contact).

## Problem 2: `radar.local` is slow on a Mac

macOS asks for both an IPv4 and an IPv6 address. The Radar360 has no IPv6 address and doesn't answer that question, so macOS waits for its 5 second mDNS timeout.

| Lookup of `radar.local` | Time        |
| ----------------------- | ----------- |
| IPv4 only               | 1.3s or less |
| IPv6 only               | 5.0s        |
| Both (the default)      | 5.0s        |

- Another IPv4-only device had the same delay. One with an IPv6 address didn't.
- A Chromium-based browser was affected. Apple's own networking library, tested outside a browser, wasn't.
- The first three lookups of `radar.local` failed outright. I didn't find out why.

### Workaround

Reserve an IP address for the device in the router and use that. Alternatively, add a name in local DNS that doesn't end in `.local`, such as `radar.home.arpa`.

## Ruled out

- **Weak Wi-Fi**: the signal was between -52 and -60 dBm, with no packet loss over 40 pings.
- **Crashing under load**: it didn't restart during the connection tests.

## See also

- [[Hardware]]
- [[Mac OS]]
