const assert = require("node:assert/strict");
const { test } = require("node:test");

test("Pro release catalogs contain matching firmware and endpoint data", () => {
  for (const firmware of ["0.6.12-1", "0.6.12", "0.6.11-1", "0.6.11"]) {
    const catalog = require(`../src/firmware/${firmware}-4.4.58.json`);
    assert.equal(catalog.fw_version, firmware);
    assert.equal(catalog.hw_version, "4.4.58");
    const endpoint = catalog.endpoints["axis0.controller.config.vel_gain"];
    assert.equal(endpoint.type, "float");
    assert.equal(endpoint.access, "rw");
    assert.ok(Number.isInteger(endpoint.id) && endpoint.id > 0);
  }
});

test("each supported Pro release maps the index event counter as readable uint32", () => {
  for (const firmware of ["0.6.12-1", "0.6.12", "0.6.11-1", "0.6.11"]) {
    const catalog = require(`../src/firmware/${firmware}-4.4.58.json`);
    const endpoint = catalog.endpoints["axis0.pos_vel_mapper.n_index_events"];
    assert.equal(endpoint.type, "uint32");
    assert.ok(endpoint.access.includes("r"));
    assert.ok(Number.isInteger(endpoint.id) && endpoint.id > 0);
  }
});
