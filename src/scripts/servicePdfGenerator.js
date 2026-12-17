const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 72;
const FOOTER_LIMIT = MARGIN;
const BODY_SIZE = 11;
const BODY_LEADING = 15;
const LIST_ITEM_GAP = 3;
const BLUE = '0.06 0.16 0.26';
const RED = '0.75 0.02 0.07';
const DARK = '0.14 0.17 0.2';
const MUTED = '0.38 0.42 0.46';
const LIGHT = '0.72 0.75 0.78';
const encoder = new TextEncoder();
const WINDOWS_1252 = new Map([
  ['€', 0x80],
  ['‚', 0x82],
  ['ƒ', 0x83],
  ['„', 0x84],
  ['…', 0x85],
  ['†', 0x86],
  ['‡', 0x87],
  ['ˆ', 0x88],
  ['‰', 0x89],
  ['Š', 0x8a],
  ['‹', 0x8b],
  ['Œ', 0x8c],
  ['Ž', 0x8e],
  ['‘', 0x91],
  ['’', 0x92],
  ['“', 0x93],
  ['”', 0x94],
  ['•', 0x95],
  ['–', 0x96],
  ['—', 0x97],
  ['˜', 0x98],
  ['™', 0x99],
  ['š', 0x9a],
  ['›', 0x9b],
  ['œ', 0x9c],
  ['ž', 0x9e],
  ['Ÿ', 0x9f]
]);

function encodeWinAnsi(text) {
  const bytes = [];

  for (const character of text) {
    const codePoint = character.codePointAt(0);
    if (codePoint <= 0x7f || (codePoint >= 0xa0 && codePoint <= 0xff)) {
      bytes.push(codePoint);
    } else if (WINDOWS_1252.has(character)) {
      bytes.push(WINDOWS_1252.get(character));
    } else {
      throw new Error(`Character is not supported by the PDF font encoding: ${character}`);
    }
  }

  return bytes;
}

function pdfText(text) {
  return `<${encodeWinAnsi(text).map((byte) => byte.toString(16).padStart(2, '0')).join('')}>`;
}

function characterWidth(character) {
  if (/[ilI.,:;'!|]/u.test(character)) return 0.25;
  if (/[MW@%]/u.test(character)) return 0.82;
  if (/\s/u.test(character)) return 0.28;
  if (/[A-ZÁÉÍÓÚÑÜ]/u.test(character)) return 0.64;
  return 0.51;
}

function measureText(text, fontSize) {
  return [...text].reduce((width, character) => width + characterWidth(character) * fontSize, 0);
}

function wrapText(text, maxWidth, fontSize) {
  const lines = [];
  let line = '';

  for (const word of text.split(/\s+/u)) {
    const candidate = line ? `${line} ${word}` : word;
    if (measureText(candidate, fontSize) <= maxWidth) {
      line = candidate;
      continue;
    }

    if (line) lines.push(line);
    line = '';

    for (const character of word) {
      const next = line + character;
      if (line && measureText(next, fontSize) > maxWidth) {
        lines.push(line);
        line = character;
      } else {
        line = next;
      }
    }
  }

  if (line) lines.push(line);
  return lines;
}

function ascii(text) {
  return encoder.encode(text);
}

function concatBytes(chunks) {
  const result = new Uint8Array(chunks.reduce((length, chunk) => length + chunk.length, 0));
  let offset = 0;

  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }

  return result;
}

function drawText(commands, text, x, y, size, font, color) {
  commands.push(
    `BT /${font} ${size} Tf ${color} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm ${pdfText(text)} Tj ET`
  );
}

function drawRule(commands, y, color, width = 0.7) {
  commands.push(`${color} RG ${width} w ${MARGIN} ${y.toFixed(2)} m ${PAGE_WIDTH - MARGIN} ${y.toFixed(2)} l S`);
}

function paragraphHeight(text, { indent = 0, prefix = '', size = BODY_SIZE, leading = BODY_LEADING } = {}) {
  const maxWidth = PAGE_WIDTH - MARGIN - (MARGIN + indent);
  return wrapText(`${prefix}${text}`, maxWidth, size).length * leading;
}

function listItemHeight(item, section, index) {
  const text = typeof item === 'string' ? item : item.text;
  const prefix = section.ordered ? `${index + 1}. ` : '• ';
  let height = paragraphHeight(text, { indent: 5, prefix });

  if (typeof item !== 'string' && item.children) {
    for (const child of item.children) {
      height += paragraphHeight(child, { indent: 20, prefix: '• ', size: 10.5, leading: 14 });
    }
  }

  return height + LIST_ITEM_GAP;
}

function createPageLayout(service, downloadDate, masthead) {
  const pages = [];
  const mastheadWidth = PAGE_WIDTH - 2 * MARGIN;
  const mastheadHeight = mastheadWidth * (masthead.height / masthead.width);
  let commands;
  let y;

  function startPage(continuation) {
    commands = [];
    pages.push(commands);

    const mastheadY = PAGE_HEIGHT - MARGIN - mastheadHeight;
    commands.push(
      `q ${mastheadWidth.toFixed(2)} 0 0 ${mastheadHeight.toFixed(2)} ${MARGIN} ${mastheadY.toFixed(2)} cm /Im1 Do Q`
    );
    drawText(commands, `Fecha de descarga: ${downloadDate}`, MARGIN, mastheadY - 14, 9.5, 'F2', BLUE);
    drawRule(commands, mastheadY - 23, BLUE, 1.1);
    y = mastheadY - 45;

    const titleSize = continuation ? 11 : 16;
    const titleLines = wrapText(service.title, PAGE_WIDTH - 2 * MARGIN, titleSize);
    for (const line of titleLines) {
      drawText(commands, line, MARGIN, y, titleSize, 'F2', DARK);
      y -= continuation ? 14 : 20;
    }

    if (continuation) {
      drawText(commands, 'Continuación', MARGIN, y - 1, 9, 'F1', MUTED);
      y -= 19;
    } else {
      y -= 3;
      if (service.fee) {
        const charge = `${service.chargeLabel} ${service.fee}`;
        for (const line of wrapText(charge, PAGE_WIDTH - 2 * MARGIN, 10.5)) {
          drawText(commands, line, MARGIN, y, 10.5, 'F2', BLUE);
          y -= 15;
        }
      }

      if (service.note) {
        y -= 1;
        const noteLines = wrapText(`Nota: ${service.note}`, PAGE_WIDTH - 2 * MARGIN, 10);
        for (const line of noteLines) {
          drawText(commands, line, MARGIN, y, 10, 'F1', MUTED);
          y -= 14;
        }
      }
      y -= 5;
    }
  }

  function ensureSpace(minimum = BODY_LEADING) {
    if (y - minimum < FOOTER_LIMIT) startPage(true);
  }

  function addParagraph(text, { indent = 0, prefix = '', size = BODY_SIZE, font = 'F1', color = DARK, leading = BODY_LEADING } = {}) {
    const x = MARGIN + indent;
    const maxWidth = PAGE_WIDTH - MARGIN - x;
    const lines = wrapText(`${prefix}${text}`, maxWidth, size);
    ensureSpace(lines.length * leading);

    for (const line of lines) {
      drawText(commands, line, x, y, size, font, color);
      y -= leading;
    }
  }

  startPage(false);

  for (const section of service.sections) {
    const sectionTitleLines = wrapText(section.title, PAGE_WIDTH - 2 * MARGIN, 12);
    const firstItemHeight = section.items.length ? listItemHeight(section.items[0], section, 0) : 0;
    ensureSpace(4 + sectionTitleLines.length * 18 + firstItemHeight);
    y -= 4;
    for (const line of sectionTitleLines) {
      ensureSpace(16);
      drawText(commands, line, MARGIN, y, 12, 'F2', RED);
      y -= 18;
    }

    section.items.forEach((item, index) => {
      const text = typeof item === 'string' ? item : item.text;
      const prefix = section.ordered ? `${index + 1}. ` : '• ';
      ensureSpace(listItemHeight(item, section, index));
      addParagraph(text, { indent: 5, prefix });

      if (typeof item !== 'string' && item.children) {
        for (const child of item.children) {
          addParagraph(child, { indent: 20, prefix: '• ', size: 10.5, leading: 14 });
        }
      }
      y -= LIST_ITEM_GAP;
    });

    y -= 8;
  }

  for (const [index, page] of pages.entries()) {
    drawRule(page, MARGIN - 16, LIGHT, 0.5);
    drawText(page, `Página ${index + 1} de ${pages.length}`, PAGE_WIDTH - MARGIN - 78, MARGIN - 40, 8.5, 'F1', MUTED);
  }

  return pages;
}

function createPdf(service, downloadDate, masthead) {
  const pages = createPageLayout(service, downloadDate, masthead);
  const objects = [];
  const pageObjectIds = [];
  let nextObjectId = 6;

  objects[1] = ascii('<< /Type /Catalog /Pages 2 0 R >>');
  objects[3] = ascii('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objects[4] = ascii('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  objects[5] = concatBytes([
    ascii(`<< /Type /XObject /Subtype /Image /Width ${masthead.width} /Height ${masthead.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${masthead.bytes.length} >>\nstream\n`),
    masthead.bytes,
    ascii('\nendstream')
  ]);

  for (const page of pages) {
    const contentObjectId = nextObjectId++;
    const pageObjectId = nextObjectId++;
    const content = ascii(page.join('\n'));

    objects[contentObjectId] = concatBytes([
      ascii(`<< /Length ${content.length} >>\nstream\n`),
      content,
      ascii('\nendstream')
    ]);
    objects[pageObjectId] = ascii(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Im1 5 0 R >> >> /Contents ${contentObjectId} 0 R >>`
    );
    pageObjectIds.push(pageObjectId);
  }

  objects[2] = ascii(
    `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`
  );

  const header = ascii('%PDF-1.4\n%RUNSAI\n');
  const chunks = [header];
  const offsets = [0];
  let offset = header.length;

  for (let id = 1; id < objects.length; id += 1) {
    const object = concatBytes([
      ascii(`${id} 0 obj\n`),
      objects[id],
      ascii('\nendobj\n')
    ]);
    offsets[id] = offset;
    chunks.push(object);
    offset += object.length;
  }

  const crossReferenceOffset = offset;
  const crossReference = [
    `xref\n0 ${objects.length}\n`,
    '0000000000 65535 f \n',
    ...offsets.slice(1).map((entry) => `${String(entry).padStart(10, '0')} 00000 n \n`),
    `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${crossReferenceOffset}\n%%EOF\n`
  ].join('');
  chunks.push(ascii(crossReference));

  return concatBytes(chunks);
}

export function createServicePdf(service, downloadDate, masthead) {
  if (!masthead.width || !masthead.height || !masthead.bytes.length) {
    throw new Error('The institutional masthead image is missing or invalid.');
  }

  return createPdf(service, downloadDate, masthead);
}
