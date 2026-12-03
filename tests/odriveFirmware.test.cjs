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

test("each supported Pro release maps both mapper index endpoints", () => {
  const expectedIds = {
    "0.6.11": { commutation: [474, 464], posVel: [452, 442] },
    "0.6.11-1": { commutation: [474, 464], posVel: [452, 442] },
    "0.6.12": { commutation: [500, 490], posVel: [478, 468] },
    "0.6.12-1": { commutation: [500, 490], posVel: [478, 468] },
  };
  for (const [firmware, ids] of Object.entries(expectedIds)) {
    const catalog = require(`../src/firmware/${firmware}-4.4.58.json`);
    for (const [mapper, [configId, countId]] of [
      ["commutation_mapper", ids.commutation],
      ["pos_vel_mapper", ids.posVel],
    ]) {
      for (const [suffix, type, id] of [
        ["config.use_index_gpio", "bool", configId],
        ["n_index_events", "uint32", countId],
      ]) {
        const path = `axis0.${mapper}.${suffix}`;
        const endpoint = catalog.endpoints[path];
        assert.ok(endpoint, `${firmware}: ${path} missing`);
        assert.equal(endpoint.type, type, `${firmware}: ${path} type`);
        assert.ok(endpoint.access?.includes("r"), `${firmware}: ${path} not readable`);
        assert.equal(endpoint.id, id, `${firmware}: ${path} ID`);
      }
    }
  }
});
