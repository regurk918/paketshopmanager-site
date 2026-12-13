// Permanent redirects for the old legal host psm.regurk.ie.
// Shipped app versions and the store listings link to these URLs, so they
// must keep answering for as long as those versions exist. The map is the
// reviewed list in psm-regurk-ie.json; anything else goes to the home page.
import data from './psm-regurk-ie.json';

const HOME = data.sonst.neu;
const MAP = new Map(data.eintraege.map((e) => [new URL(e.alt).pathname, e.neu]));

export default {
  fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
    const target = new URL(MAP.get(url.pathname) ?? MAP.get(path) ?? HOME);
    // Keep a query string (campaign parameters) but never a path we do not know
    if (url.search && !target.search) target.search = url.search;
    return new Response(null, {
      status: 301,
      headers: { Location: target.toString(), 'Cache-Control': 'public, max-age=3600' },
    });
  },
};
