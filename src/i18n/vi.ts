// Tiếng Việt (chuẩn như ở Việt Nam), xưng hô "bạn", câu ngắn và đơn giản.
// Vietnamesisch: Standard wie in Vietnam, durchgehend „bạn“ (nie quý khách, anh/chị, ông/bà, các bạn), volle
// Diakritika in NFC, traditionelle Tonzeichen-Stellung (hòa, thủy, hủy, xóa). Begriffe exakt wie in der App
// (paketshop-app i18n/locales/vi.json und vi-glossar.md, Glossar auch in AGENTS.md Abschnitt 13):
// bưu kiện (Paket), số bưu kiện, hãng vận chuyển (Paketdienst), kệ / ngăn (Regal / Fach), vị trí (Lagerort),
// nhận hàng (Eingang), lấy (Abholung durch den Kunden), đánh dấu đã lấy (als abgeholt markieren),
// thời hạn giữ hàng (Lagerfrist), quét nhãn (Label scannen), gói đăng ký (Abo), dùng thử miễn phí (gratis testen),
// Cài đặt (Einstellungen), Đổi điện thoại (Handy wechseln), thêm (Paket erfassen; „falsch erfasst“ = ghi sai),
// nhập từ tệp (importieren; „nhập“ allein heißt nur eintippen), bằng tay (manuell, nie „nhập tay“), tính năng
// (Funktion, nicht chức năng), không (nicht; chưa nur für „noch nicht“). „Paketshop“ bleibt deutsch.
// Preise und Bedingungen exakt wie auf Deutsch. Noch nicht von einem Muttersprachler gegengelesen.
import type { Texte } from './de';

export const vi: Texte = {
  gegengelesen_von: 'chưa được người bản ngữ đọc lại',
  meta: {
    title: 'Paketshop Manager – tìm bưu kiện theo số',
    description:
      'Ứng dụng cho Paketshop của bạn: mỗi bưu kiện được cấp một số, khi khách đến lấy chỉ cần nhập 3 chữ cái. Miễn phí 30 ngày, sau đó 1,99 €/tháng.',
    ogTitle: 'Nhập 3 chữ cái. Thấy ngay bưu kiện.',
    ogDescription:
      'Paketshop Manager cấp cho mỗi bưu kiện một số. Miễn phí 30 ngày, sau đó 1,99 € mỗi tháng. Cho iPhone và Android.',
    ogBildAlt: 'Paketshop Manager: “{titel}” trên nền tím, bên cạnh là điện thoại với màn hình tìm kiếm của ứng dụng.',
    titelMuster: '{h1} – Paketshop Manager',
    ogPreis: '<b>Miễn phí 30 ngày</b>, sau đó 1,99 €/tháng',
  },
  kopf: {
    sprung: 'Đến phần tải ứng dụng',
    sprungInhalt: 'Đến nội dung chính',
    impressum: 'Impressum',
    appLaden: 'Tải ứng dụng',
    sprache: 'Ngôn ngữ',
    spracheWaehlen: 'Chọn ngôn ngữ, hiện tại: Tiếng Việt',
    andereSprachen: 'Ngôn ngữ khác',
  },
  cta: {
    knopf: 'Dùng thử miễn phí 30 ngày',
    imAppStore: 'trên App Store',
    beiGooglePlay: 'trên Google Play',
    preiszeileLang:
      'Sau đó 1,99 € mỗi tháng hoặc 19,99 € mỗi năm, đã bao gồm VAT. Để bắt đầu, bạn chọn gói đăng ký trong cửa hàng ứng dụng. Nếu bạn hủy chậm nhất 24 giờ trước khi hết thời gian dùng thử, bạn không phải trả gì.',
    preiszeileKurz: 'sau đó 1,99 €/tháng',
    altAndroid: 'Điện thoại Android? Vào Google Play tại đây.',
    altIos: 'iPhone? Vào App Store tại đây.',
  },
  hero: {
    anhaenger: 'Ứng dụng cho Paketshop của bạn',
    h1: 'Nhập 3 chữ cái. Thấy ngay bưu kiện.',
    markiert: 'bưu',
    unterzeile:
      'Khi nhận hàng, mỗi bưu kiện được cấp một số. Bạn viết số đó lên bưu kiện rồi đặt lên kệ. Khi khách đến, bạn nhập 3 chữ cái của tên – và ứng dụng cho bạn thấy số.',
    handyAlt:
      'Tìm bưu kiện trong ứng dụng (màn hình bằng tiếng Đức): đã nhập “Mül”, hiện Peter Müller với số 3 và vị trí Regal 1 + Fach 2.',
    fakten: ['Cho iPhone và Android', '{sprachen}', 'Không cần tài khoản'],
  },
  demo: {
    titel: 'Thử ngay',
    label: 'Nhập 3 chữ cái của tên hoặc họ.',
    platzhalter: 'ví dụ: Mül hoặc Yıl',
    hinweis: 'Ít nhất 3 chữ cái',
    beispiele: 'Điền ví dụ',
    leer: 'Số bưu kiện sẽ hiện ở đây.',
    keinTreffer: 'Không có bưu kiện nào cho “{q}”. Trong ứng dụng thật, ở đây bạn sẽ thấy bưu kiện của chính bạn.',
    andereSchrift: 'Tên trên nhãn được viết bằng chữ Latinh. Hãy thử, ví dụ, “Mül”.',
    statisch: 'Khi bạn nhập “Yıl”, kết quả sẽ trông như thế này:',
    fuss: 'Dữ liệu mẫu, tên tự đặt.',
    orte: ['Kệ 1 · Ngăn 2', 'Kệ 2', 'Phòng sau', 'Kệ 3 · Ngăn 1', 'Kệ 3 · Ngăn 1', 'Kệ 2 · Ngăn 3'],
  },
  problem: {
    titel: 'Bạn thấy quen không?',
    karten: [
      { titel: 'Lục tìm', text: '“Lấy hàng tên Yılmaz.” Thế là bạn lục cả chồng hàng. Từng bưu kiện một.' },
      { titel: 'Hàng người chờ', text: 'Ba người đang chờ. Bạn vẫn còn tìm bưu kiện đầu tiên.' },
      { titel: 'Nhầm lẫn', text: 'Hai người tên Müller, hai bưu kiện. Và bưu kiện sai được đưa qua quầy.' },
      { titel: 'Người làm thêm', text: 'Bạn vừa ra ngoài một chút – thì điện thoại reo: “Bưu kiện của Becker để ở đâu?”' },
      { titel: 'Thời hạn', text: 'Bưu kiện đã nằm đây lâu lắm rồi. Có phải gửi trả lại không? Chẳng ai biết chắc.' },
    ],
    uebergang: 'Vấn đề không nằm ở cái kệ của bạn. Mà ở việc xếp theo tên.',
  },
  loesung: {
    titel: 'Số thay cho tên. Chỉ 3 bước.',
    regalLabel: 'Năm bưu kiện giờ nằm ngay ngắn trên kệ, đánh số từ 1 đến 5.',
    schritt: 'Bước',
    schritte: [
      {
        titel: 'Bưu kiện đến',
        text: 'Quét nhãn bằng máy ảnh. Ứng dụng đọc tên và hãng vận chuyển. Nếu có lúc không được, bạn nhập cả hai bằng tay. Sau đó bưu kiện được cấp số.',
      },
      {
        titel: 'Viết số, đặt lên kệ',
        text: 'Viết số thật to lên bưu kiện. Nếu muốn, bạn chọn thêm ngăn trong ứng dụng, ví dụ “Kệ 2 · Ngăn 1”.',
      },
      {
        titel: 'Khách đến',
        text: 'Nhập 3 chữ cái của tên hoặc họ. Ứng dụng hiện số. Lấy bưu kiện, đánh dấu đã lấy, xong. Sau đó số này lại được dùng cho bưu kiện khác.',
      },
    ],
  },
  ablauf: {
    titel: 'Từ lúc nhận hàng đến lúc khách lấy',
    einleitung: 'Ứng dụng thật, màn hình thật. Ở quầy, mọi việc diễn ra như thế này. (Ảnh chụp màn hình là ứng dụng bằng tiếng Đức.)',
    einleitungVideo: 'Ứng dụng thật, quay màn hình thật, {n} giây. Không có tiếng, phụ đề giải thích tất cả.',
    liste: 'Ba màn hình của ứng dụng, trên điện thoại hãy vuốt sang ngang',
    schirme: [
      {
        titel: 'Nhận hàng',
        text: 'Sau khi quét, bưu kiện được cấp số, ở đây là số 5.',
        alt: 'Thông báo trong ứng dụng (màn hình bằng tiếng Đức): đã lưu bưu kiện. Số 5 cỡ lớn. Viết số này lên bưu kiện của John Chen.',
      },
      {
        titel: 'Tìm kiếm',
        text: 'Nhập “Mül”, số 3 hiện ra ngay cùng vị trí.',
        alt: 'Tìm bưu kiện trong ứng dụng (màn hình bằng tiếng Đức): đã nhập “Mül”, bên dưới là Peter Müller với số 3 và vị trí Regal 1 + Fach 2.',
      },
      {
        titel: 'Khách lấy',
        text: 'Đưa bưu kiện cho khách, nhấn “Đánh dấu đã lấy” – số này lại được dùng tiếp.',
        alt: 'Khách lấy hàng trong ứng dụng (màn hình bằng tiếng Đức): số 2, Hans Lehmann, Regal 2 + Fach 1, bên dưới là nút “Als abgeholt markieren” (đánh dấu đã lấy).',
      },
    ],
    textfassung:
      'Bản chữ: ba màn hình thật của ứng dụng, bằng tiếng Đức, với tên tự đặt. Sau khi quét, ứng dụng hiện số 5 cho John Chen. Khi tìm, chỉ cần nhập “Mül” là Peter Müller hiện ra với số 3 và vị trí. Khi khách lấy hàng, bạn nhấn “Đánh dấu đã lấy”.',
  },
  funktionen: {
    titel: 'Mọi thứ bạn cần ở quầy.',
    kacheln: [
      { titel: 'Vị trí', text: 'Tạo kệ và ngăn. Ứng dụng cho bạn biết bưu kiện nằm ở đâu.' },
      {
        titel: 'Thời hạn giữ hàng',
        text: 'Chỉnh riêng cho từng hãng vận chuyển, mặc định 7 ngày. Bưu kiện quá hạn được đánh dấu màu đỏ, nếu muốn thì có cả thông báo.',
      },
      { titel: 'Tất cả bưu kiện', text: 'Một danh sách mọi bưu kiện đang có trong cửa hàng, có bộ lọc bưu kiện quá hạn.' },
      { titel: 'Số quay vòng', text: 'Khách đã lấy bưu kiện? Số của nó lại được dùng tiếp. Nhờ vậy các số luôn nhỏ.' },
      { titel: '{anzahl}', text: '{sprachen}. Tiếng Ả Rập còn hiển thị từ phải sang trái.' },
      { titel: 'Dễ đọc', text: 'Giao diện sáng hoặc tối, bốn cỡ chữ.' },
      { titel: 'Không cần tài khoản', text: 'Không phải tạo tài khoản, không có mật khẩu.' },
      { titel: 'Tự học', text: 'Khi bạn sửa một lần nhận dạng, ứng dụng ghi nhớ mẫu đó, ngay trên điện thoại của bạn.' },
    ],
  },
  daten: {
    titel: 'Dữ liệu bưu kiện ở lại trong cửa hàng của bạn.',
    text: 'Tên, số, vị trí: tất cả chỉ được lưu trên điện thoại của bạn. Không đám mây, không tài khoản, không quảng cáo. Ngay cả chúng tôi cũng không xem được dữ liệu của bạn. Tính năng nhận dạng chữ chạy ngay trên điện thoại.',
    link: 'Đọc chính sách quyền riêng tư (bằng tiếng Anh)',
    ehrlichTitel: 'Nói thật nhé',
    ehrlich: [
      'Mỗi cửa hàng một điện thoại. Mỗi điện thoại tự đếm số riêng.',
      'Nếu bạn xóa ứng dụng, dữ liệu cũng mất theo.',
      'Việc khách lấy hàng, bạn vẫn xác nhận với hãng vận chuyển như thường lệ. Paketshop Manager không thay thế thiết bị hay ứng dụng của hãng.',
      'Tên hoặc hãng vận chuyển bị ghi sai? Hãy đánh dấu bưu kiện là đã lấy rồi tạo lại. Sau khi lưu, bạn chỉ đổi được vị trí.',
    ],
  },
  preis: {
    titel: 'Một giá. Đủ mọi thứ.',
    gratis: 'Miễn phí 30 ngày',
    monat: { vor: 'sau đó', preis: '1,99 €', nach: 'mỗi tháng' },
    jahr: { vor: 'hoặc', preis: '19,99 €', nach: 'mỗi năm' },
    umgerechnet: '(khoảng 1,67 € mỗi tháng)',
    tag: 'Chưa đến 7 cent mỗi ngày.',
    haken: ['Đủ mọi tính năng', 'iPhone và Android', 'Không quảng cáo'],
    klein:
      'Giá đã bao gồm VAT. Gói đăng ký và việc thanh toán đều qua App Store hoặc Google Play. Không có gói đăng ký thì không dùng được ứng dụng. Gói đăng ký tự động gia hạn nếu bạn không hủy chậm nhất 24 giờ trước khi hết hạn – điều này cũng áp dụng cho thời gian dùng thử. Paketshop Manager dành cho mục đích kinh doanh (xem {agb}).',
    agb: 'điều khoản, bằng tiếng Anh',
  },
  faq: { titel: 'Câu hỏi, trả lời ngắn gọn' },
  regal: {
    titel: 'Từ trên kệ: video ngắn và mẹo cho Paketshop của bạn',
    einleitung: 'Video ngắn và mẹo mới từ công việc hằng ngày ở Paketshop sẽ có ở đây.',
    mehr: 'Xem thêm trên kệ',
    geladen: 'Đã tải thêm {n} bài.',
    ctaTitel: 'Một ngăn trống đang chờ bưu kiện đầu tiên của bạn.',
    endeTitel: 'Kệ đã trống – tạm thời là vậy.',
    endeText: 'Đến lúc cấp số đầu tiên của bạn rồi.',
    arten: { reel: 'Reel', tipp: 'Mẹo', frage: 'Hỏi nhanh', clip: 'Video', neu: 'Mới trong ứng dụng' },
    mehrZu: 'Xem thêm về “{titel}”',
    seiteTitel: 'Từ trên kệ, trang {n}',
    seiteBeschreibung:
      'Video ngắn và mẹo cho Paketshop của bạn: tìm bưu kiện theo số, ghi tên cho kệ, theo dõi thời hạn giữ hàng.',
    seiteIntro: 'Video ngắn và mẹo cho Paketshop của bạn.',
    beitraege: 'Bài viết, trang {n}',
    zurStartseite: 'Về trang chủ',
  },
  schluss: {
    titel: 'Số đầu tiên của bạn đang chờ.',
    text: 'Tải Paketshop Manager, bắt đầu 30 ngày dùng thử miễn phí và cấp số 1 cho bưu kiện tiếp theo.',
    badgeAppStore: 'Tải về trên App Store',
    badgeGooglePlay: 'Tải về trên Google Play',
    fuerIphone: 'cho iPhone',
    fuerAndroid: 'cho Android',
    qrHinweis: 'Quét bằng máy ảnh của điện thoại.',
  },
  steckbrief: {
    titel: 'Paketshop Manager trong nháy mắt',
    eintraege: [
      ['Là gì', 'Ứng dụng cho Paketshop: khi nhận hàng, mỗi bưu kiện được cấp một số; khi khách đến lấy, chỉ cần 3 chữ cái của tên.'],
      ['Cho ai', 'Späti, ki-ốt, cửa hàng văn phòng phẩm và các cửa hàng nhỏ khác có nhận bưu kiện như một Paketshop. Dùng cho mục đích kinh doanh.'],
      ['Giá', 'Miễn phí 30 ngày, sau đó 1,99 € mỗi tháng hoặc 19,99 € mỗi năm, đã bao gồm VAT. Không có gói đăng ký thì không dùng được.'],
      ['Thiết bị', 'iPhone từ iOS 16.4 và điện thoại Android. Không có phiên bản riêng cho iPad.'],
      ['Ngôn ngữ', '{sprachen}'],
      ['Dữ liệu', 'Chỉ lưu trên điện thoại. Không tài khoản, không đám mây, không quảng cáo.'],
      ['Nhà cung cấp', 'REGURK LIMITED, Dublin'],
    ],
  },
  fuss: {
    datenschutz: 'Quyền riêng tư',
    agb: 'Điều khoản',
    support: 'Hỗ trợ',
    rechtHinweis: 'Các văn bản pháp lý của chúng tôi có bằng tiếng Đức và tiếng Anh.',
    firma: 'Paketshop Manager là ứng dụng của REGURK LIMITED, Dublin.',
    marken:
      'DHL, UPS, GLS, Hermes và DPD là nhãn hiệu của các chủ sở hữu tương ứng. Paketshop Manager là sản phẩm độc lập và không liên kết với các công ty này.',
    apple:
      'Apple và logo Apple là nhãn hiệu của Apple Inc. App Store là nhãn hiệu dịch vụ của Apple Inc. Google Play và logo Google Play là nhãn hiệu của Google LLC.',
    sprachen: 'Ngôn ngữ',
  },
  leiste: {
    label: 'Tải ứng dụng',
    gratis: 'Miễn phí 30 ngày',
    dann: 'sau đó 1,99 €/tháng',
    laden: 'Tải',
    zusatz: ': Paketshop Manager, miễn phí 30 ngày',
    andere: 'Tải ứng dụng',
    andereKlein: 'iPhone hoặc Android',
  },
  planB: {
    titel: 'Không mở được cửa hàng ứng dụng?',
    text: 'Instagram và TikTok đôi khi chặn liên kết đến cửa hàng ứng dụng. Hãy làm thế này:',
    schritte: [
      'Nhấn vào ⋯ ở góc trên bên phải.',
      'Chọn “Mở trong trình duyệt” (theo ngôn ngữ của điện thoại, ví dụ “Im Browser öffnen”).',
      'Ở đó, nhấn “Dùng thử miễn phí 30 ngày”.',
    ],
    kopieren: 'Sao chép liên kết',
    kopiert: 'Đã sao chép ✓',
    kopiertFehler: 'Liên kết đã được chọn ở trên, hãy sao chép ngay',
    schliessen: 'Đóng',
    zusatzIos: 'Hoặc mở App Store và tìm “Paketshop Manager”.',
    zusatzAndroid: 'Hoặc mở Google Play và tìm “Paketshop Manager”.',
    skizze: 'Hình minh họa: nhấn vào ba dấu chấm ở góc trên bên phải, rồi chọn “Mở trong trình duyệt”.',
    skizzeOeffnen: 'Mở trong trình duyệt',
    skizzeTeilen: 'Chia sẻ liên kết',
    link: 'Liên kết đến trang này',
  },
  seite404: {
    title: 'Ngăn này trống – Paketshop Manager',
    h1: 'Ngăn này trống.',
    text: 'Trang này không có (hoặc không còn nữa). Kệ hàng Paketshop của bạn ở đây:',
    knopf: 'Về trang chủ',
  },
  qr: {
    title: 'Tải Paketshop Manager',
    h1: 'Tải Paketshop Manager',
    waehle: 'Chọn cửa hàng ứng dụng của bạn:',
    warte: 'Chờ một chút, cửa hàng ứng dụng đang mở …',
  },
  recht: {
    hinweis: 'Các văn bản pháp lý chỉ có bằng tiếng Đức và tiếng Anh.',
    ersatzHinweis: 'văn bản bằng tiếng Anh',
    beschreibung: '{titel} – Paketshop Manager, một ứng dụng của REGURK LIMITED, Dublin.',
  },
  appSprachen: {
    namen: {
      de: 'tiếng Đức',
      en: 'tiếng Anh',
      tr: 'tiếng Thổ Nhĩ Kỳ',
      ar: 'tiếng Ả Rập',
      ru: 'tiếng Nga',
      hy: 'tiếng Armenia',
      vi: 'tiếng Việt',
    },
    namenSatz: {
      de: 'tiếng Đức',
      en: 'tiếng Anh',
      tr: 'tiếng Thổ Nhĩ Kỳ',
      ar: 'tiếng Ả Rập',
      ru: 'tiếng Nga',
      hy: 'tiếng Armenia',
      vi: 'tiếng Việt',
    },
    verbinden: { liste: [', ', ', '], satz: [', ', ' và '], oder: [', ', ' hoặc '] },
    anzahl: { 4: '4 ngôn ngữ', 5: '5 ngôn ngữ', 6: '6 ngôn ngữ', 7: '7 ngôn ngữ' },
    hinweis: 'Tiếng Việt trong ứng dụng sắp ra mắt. Hiện giờ ứng dụng có {satz}.',
  },
  clip: { abspielen: 'Phát video' },
  jsonLd: { os: 'iOS 16.4 trở lên, Android' },
};
