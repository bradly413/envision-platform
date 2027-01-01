const {describe, it} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const builderSource = fs.readFileSync(
  path.join(__dirname, '..', 'admin-dashboard', 'src', 'pages', 'PortalEditorV2Page.jsx'),
  'utf8',
);

function simulateQualityWarningUpdates({bailOutOnEqualWarnings, maxRenders = 25}) {
  let warnings = [];
  let renders = 0;

  function render() {
    renders += 1;
    if (renders > maxRenders) {
      throw new Error(`quality warning updates exceeded ${maxRenders} renders`);
    }

    // Portal preview hydration returns a new object every render unless memoized.
    const normalizedPreview = {mode: 'portal', renderId: renders};
    const nextWarnings = normalizedPreview ? ['Logo rationale is thin'] : [];
    const unchanged = bailOutOnEqualWarnings
      && warnings.length === nextWarnings.length
      && warnings.every((warning, index) => warning === nextWarnings[index]);

    if (!unchanged) {
      warnings = nextWarnings;
      render();
    }
  }

  render();
  return {renders, warnings};
}

describe('builder preview stability', () => {
  it('memoizes hydrated portal preview so effect deps stay stable across unrelated renders', () => {
    assert.match(builderSource, /const normalizedPreview = useMemo\(/);
    assert.match(
      builderSource,
      /\[extractedJSON, outputMode, plan, selectedClientRecord, styleMode\]/,
    );
  });

  it('does not replace qualityWarnings with a new array when the warning text is unchanged', () => {
    assert.match(
      builderSource,
      /current\.every\(\(warning, index\) => warning === nextWarnings\[index\]\)/,
    );
  });

  it('stops the quality-warning update loop once identical warnings are reused', () => {
    assert.throws(
      () => simulateQualityWarningUpdates({bailOutOnEqualWarnings: false}),
      /exceeded 25 renders/,
    );

    const settled = simulateQualityWarningUpdates({bailOutOnEqualWarnings: true});
    assert.equal(settled.renders, 2);
    assert.deepEqual(settled.warnings, ['Logo rationale is thin']);
  });
});
