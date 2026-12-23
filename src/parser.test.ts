import { expect, test } from 'vitest';
import type { Node } from './ast';
import { declarations, parse } from './parser';

type Case = [string, Node[]];

const cases: Case[] = [
  [
    '/* comment */',
    [
      {
        type: 'comment',
        value: ' comment ',
        start: { line: 1, column: 1 },
        end: { line: 1, column: 14 },
      },
    ],
  ],
  [
    '/* comment \n comment */',
    [
      {
        type: 'comment',
        value: ' comment \n comment ',
        start: { line: 1, column: 1 },
        end: { line: 2, column: 12 },
      },
    ],
  ],
  [
    '/* comment */ /* comment */',
    [
      {
        type: 'comment',
        value: ' comment ',
        start: { line: 1, column: 1 },
        end: { line: 1, column: 14 },
      },
      {
        type: 'comment',
        value: ' comment ',
        start: { line: 1, column: 15 },
        end: { line: 1, column: 28 },
      },
    ],
  ],
  [
    ' color: red; ',
    [
      {
        type: 'declaration',
        property: 'color',
        value: 'red',
        start: { line: 1, column: 2 },
        end: { line: 1, column: 13 },
      },
    ],
  ],
  [
    'text-align/**/ /*:*/ : /*:*//**/ center',
    [
      {
        type: 'declaration',
        property: 'text-align',
        value: 'center',
        start: { line: 1, column: 1 },
        end: { line: 1, column: 40 },
      },
    ],
  ],

  // non-ascii
  [
    'font-family: "微软雅黑";',
    [
      {
        type: 'declaration',
        property: 'font-family',
        value: '"微软雅黑"',
        start: { line: 1, column: 1 },
        end: { line: 1, column: 21 },
      },
    ],
  ],
  [
    'content: "→"; color: red;',
    [
      {
        type: 'declaration',
        property: 'content',
        value: '"→"',
        start: { line: 1, column: 1 },
        end: { line: 1, column: 14 },
      },
      {
        type: 'declaration',
        property: 'color',
        value: 'red',
        start: { line: 1, column: 15 },
        end: { line: 1, column: 26 },
      },
    ],
  ],
];

test.each(cases)('should parse `%s`', (source, nodes) => {
  const result = parse(source);
  expect(result).toEqual(nodes);
});

const snapshots = [
  [
    'parses when comment precedes colon',
    'text-align/**/ /*:*/ : /*:*//**/ center',
  ],
  ['parses single declaration', 'background-color: #C0FFEE;'],
  [
    'parse multiple declarations',
    `background: -webkit-gradient(linear, left top, left bottom, from(white), to(black));
      content  :  " "  ; /* comment */
      foo:bar;-o-transition:all .5s`,
  ],
];

test.each(snapshots)('should parse `%s`', (description, source) => {
  const result = parse(source);
  expect(result).toMatchSnapshot();
});

const errors: [unknown, string | RegExp][] = [
  ...([
    undefined,
    null,
    true,
    false,
    NaN,
    0,
    1,
    {},
    ['Array'],
    new Date(),
    () => Function,
  ].map((value) => [
    value,
    `Expected first argument to be a string, got ${typeof value}`,
  ]) as [unknown, string][]),
  ['overflow', /Invalid CSS declaration/],
  ['/* comment', /Unterminated CSS comment/],
  ['"foo', /Unterminated CSS string/],
];

test.each(errors)('should throw `%s`', (value, message) => {
  expect(() => parse(value)).toThrow(message);
});

const urls = [
  'url(data:image/png;base64,iVBORw0KGgo=)',
  'URL( data:image/png;base64,AA== )',
  'url(a;b\\);c)',
  'url(a(b;c)',
  "url(data:image/svg+xml;utf8,<svg id='a'/>)",
  'url(http://x.test/*.png;v=1)',
  'no-repeat,url(a;b) center',
];

test.each(urls)('should keep `%s` in one value', (url) => {
  expect(declarations(`background: ${url}; color: red`)).toMatchObject([
    { property: 'background', value: url },
    { property: 'color', value: 'red' },
  ]);
});

test('should run an unclosed url() to the end of input', () => {
  expect(declarations('background: url(a;color:red')).toMatchObject([
    { property: 'background', value: 'url(a;color:red' },
  ]);
});

const blocks = [
  'rgb(1;2)',
  '[a;b]',
  '{a;b}',
  'calc((1px;2px) + [)];3px)',
  'url("a)" ;b)',
  'a\\( b',
  '\\)url(x "a;)")',
  'a) b]',
];

test.each(blocks)('should end `%s` at the right `;`', (value) => {
  expect(declarations(`--x: ${value}; color: red`)).toMatchObject([
    { property: '--x', value },
    { property: 'color', value: 'red' },
  ]);
});
