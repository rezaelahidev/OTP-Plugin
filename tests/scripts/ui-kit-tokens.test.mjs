import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { generateTokens } from "../../tools/generate-ui-kit-tokens.mjs";

const source =
  '@font-face { font-family: "Fixture"; src: url("font.woff2"); }\n:root { --mp-brand-500: #6ac847; --mp-space-1: 4px; --mp-unused: 10px; }';
const pin = {
  repository: "https://github.com/rezaelahidev/melipayamak-ui-kit",
  revision: "d48008a69cdb6a8ff341f9e2ac0a88665e0b17f4",
  path: "styles/tokens.css",
  sha256: createHash("sha256").update(source).digest("hex"),
};
const consumer =
  ".fixture { color: var(--mp-brand-500); padding: var(--mp-space-1); }";

test("distribution is deterministic and contains only consumed scoped declarations", () => {
  const output = generateTokens(source, pin, consumer);
  assert.equal(output, generateTokens(source, pin, consumer));
  assert.match(
    output,
    /#otp-plugin-admin-app,\n\.otp-app__modal,\n\.otp-app__logs-filter-modal \{/,
  );
  assert.match(output, /--mp-brand-500: #6ac847;/);
  assert.match(output, /--mp-space-1: 4px;/);
  assert.doesNotMatch(output, /@font-face|url\(|:root|--mp-unused|\.fixture/);
});

test("builder tokens are limited to builder consumption and retain admin scopes", () => {
  const builderSource =
    ":root { --mp-brand-500: #6ac847; --mp-space-1: 4px; --mp-neutral-900: #474b53; --mp-fs-sm: 13px; --mp-unused: 10px; }";
  const builderPin = {
    ...pin,
    sha256: createHash("sha256").update(builderSource).digest("hex"),
  };
  const adminConsumer =
    ".admin { color: var(--mp-brand-500); padding: var(--mp-space-1); }";
  const builderConsumer =
    ".builder { color: var(--mp-neutral-900); font-size: var(--mp-fs-sm); }";
  const output = generateTokens(
    builderSource,
    builderPin,
    adminConsumer,
    builderConsumer,
  );
  const adminBlock = output.match(
    /#otp-plugin-admin-app,\n\.otp-app__modal,\n\.otp-app__logs-filter-modal \{\n([\s\S]*?)\n\}/,
  );
  const builderBlock = output.match(
    /\.otp-auth-block__inspector,\n\.otp-elementor-editor-control \{\n([\s\S]*?)\n\}/,
  );
  const tokenNames = (declarations) =>
    [...declarations.matchAll(/^\s*(--mp-[a-z0-9-]+):/gm)].map(
      (match) => match[1],
    );

  assert.ok(adminBlock);
  assert.ok(builderBlock);
  assert.deepEqual(tokenNames(adminBlock[1]), [
    "--mp-brand-500",
    "--mp-space-1",
  ]);
  assert.deepEqual(tokenNames(builderBlock[1]), [
    "--mp-neutral-900",
    "--mp-fs-sm",
  ]);
  assert.doesNotMatch(output, /--mp-unused|\.admin|\.builder/);
});

test("source drift, foreign source pins and unknown token consumption fail closed", () => {
  assert.throws(
    () => generateTokens(source + "\nbody { color: red; }", pin, consumer),
    /pinned SHA-256/,
  );
  assert.throws(
    () =>
      generateTokens(
        source,
        { ...pin, repository: "https://example.test/kit" },
        consumer,
      ),
    /Invalid UI Kit source pin/,
  );
  assert.throws(
    () => generateTokens(source, { ...pin, revision: "main" }, consumer),
    /Invalid UI Kit source pin/,
  );
  assert.throws(
    () => generateTokens(source, pin, ".fixture { color: var(--mp-missing); }"),
    /unknown UI Kit token/,
  );
  assert.throws(
    () =>
      generateTokens(
        source,
        pin,
        consumer,
        ".builder { color: var(--mp-missing); }",
      ),
    /unknown UI Kit token/,
  );
});

test("font or component content cannot be smuggled into declaration output", () => {
  const invalidSource =
    ':root { --mp-font: url("https://example.test/font"); }';
  const invalidPin = {
    ...pin,
    sha256: createHash("sha256").update(invalidSource).digest("hex"),
  };
  assert.throws(
    () =>
      generateTokens(
        invalidSource,
        invalidPin,
        "a { font-family: var(--mp-font); }",
      ),
    /Unexpected canonical token declaration/,
  );
});

test("committed artifact contains no global rules, fonts, URLs or foreign variables", () => {
  const artifact = readFileSync(
    new URL("../../assets/css/ui-kit-tokens.css", import.meta.url),
    "utf8",
  );
  const css = artifact.replace(/\/\*[\s\S]*?\*\//g, "").trim();
  const rules = [...css.matchAll(/^([^{}]+)\{([^{}]+)\}$/gm)];
  assert.equal(rules.length, 2);
  assert.equal(
    rules[0][1].trim(),
    "#otp-plugin-admin-app,\n.otp-app__modal,\n.otp-app__logs-filter-modal",
  );
  assert.equal(
    rules[1][1].trim(),
    ".otp-auth-block__inspector,\n.otp-elementor-editor-control",
  );
  assert.deepEqual(
    [...rules[1][2].matchAll(/^\s*(--mp-[a-z0-9-]+):/gm)].map(
      (match) => match[1],
    ),
    [
      "--mp-neutral-700",
      "--mp-neutral-900",
      "--mp-fs-xs",
      "--mp-fs-sm",
      "--mp-fs-body",
      "--mp-space-2",
    ],
  );
  assert.doesNotMatch(css, /@|url\(|:root|--otp-/);
});
