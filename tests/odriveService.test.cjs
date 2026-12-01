const assert = require("node:assert/strict");
const { test } = require("node:test");
const { axisStateOptions, valueRequest, valueResponse, planConfigurationAccess, planConfigurationWrites, executeConfigurationWrites, firmwareVersionEndpoints, readFirmwareVersion, targetIncludes, simulateConfigurationAccess } = require("../src/odriveService.ts");
const { endpointGroup, endpointMatches, filterEndpointChoices } = require("../src/odriveEndpointSearch.ts");

test("provides all documented axis states as named selections", () => {
  assert.deepEqual(axisStateOptions.map((option) => option.value), [
    0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
  ]);
  assert.equal(axisStateOptions.find((option) => option.value === 8).label, "CLOSED LOOP CONTROL");
});

test("groups and searches endpoint paths and IDs", () => {
  assert.equal(endpointGroup("axis0.controller.config.vel_gain"), "axis0.controller.config");
  assert.equal(endpointGroup("config.dc_bus_undervoltage_trip_level"), "config");
  assert.equal(endpointMatches("axis0.controller.config.vel_gain", 406, "controller vel gain"), true);
  assert.equal(endpointMatches("axis0.controller.config.vel_gain", 406, "406"), true);
  assert.equal(endpointMatches("axis0.controller.config.vel_gain", 406, "torque"), false);
});

test("endpoint filter narrows both groups and endpoint choices", () => {
  const endpoints = [
    ["axis0.controller.config.vel_gain", { id: 406 }],
    ["axis0.controller.config.pos_gain", { id: 405 }],
    ["config.dc_bus_undervoltage_trip_level", { id: 200 }],
  ];
  const filtered = filterEndpointChoices(endpoints, "vel 406");
  assert.deepEqual(filtered.groups, ["axis0.controller.config"]);
  assert.deepEqual(filtered.endpoints.map(([name]) => name), ["axis0.controller.config.vel_gain"]);
  assert.deepEqual(filterEndpointChoices(endpoints, "missing"), { endpoints: [], groups: [] });
  assert.deepEqual(filterEndpointChoices(endpoints, "").groups, ["axis0.controller.config", "config"]);
});

test("target scopes select only the intended drives", () => {
  const drives = [{ owner: true, axis: true }, { owner: false, axis: true }, { owner: false, axis: false }, { owner: false, axis: false }];
  const selected = (scope) => drives.map(({ owner, axis }) => targetIncludes({ scope, isOwner: owner, sameAxis: axis }));
  assert.deepEqual(selected("none"), [false, false, false, false]);
  assert.deepEqual(selected("drive"), [true, false, false, false]);
  assert.deepEqual(selected("axis"), [true, true, false, false]);
  assert.deepEqual(selected("all"), [true, true, true, true]);
});

test("constructs typed value access requests and preserves signed int32 bits", () => {
  assert.deepEqual(valueRequest(406, "float", "read", ""), {
    opcode: 0,
    endpoint_id: 406,
    data_type_specifier: 1,
    bool_value: false,
    float_value: 0,
    uint_value: 0,
  });
  assert.equal(valueRequest(25, "int32", "write", "-1").uint_value, 4294967295);
  assert.equal(valueRequest(25, "bool", "write", "true").bool_value, true);
  assert.equal(valueRequest(25, "float", "write", "1.1").float_value, Math.fround(1.1));
});

test("rejects invalid endpoints and values", () => {
  assert.throws(() => valueRequest(65536, "uint8", "read", ""));
  assert.throws(() => valueRequest(1, "uint8", "write", "256"));
  assert.throws(() => valueRequest(1, "int32", "write", "-2147483649"));
  assert.throws(() => valueRequest(1, "float", "write", ""));
  assert.throws(() => valueRequest(1, "float", "write", "1e100"));
  assert.throws(() => valueRequest(1, "bool", "write", ""));
});

test("validates response identity and safely decodes signed and unsigned values", () => {
  const response = { opcode: 1, endpoint_id: 25, uint_value: 18446744073709551615n };
  assert.equal(valueResponse(response, 25, "int32", "write"), "-1");
  assert.throws(() => valueResponse(response, 26, "int32", "write"));
  assert.throws(() => valueResponse(response, 25, "uint8", "write"));
  assert.throws(() => valueResponse({ ...response, uint_value: Number(response.uint_value) }, 25, "int32", "write"));
  assert.equal(valueResponse({ opcode: 0, endpoint_id: 25, bool_value: false }, 25, "bool", "read"), "false");
});

test("reads and validates firmware fields sequentially and stops when cancelled", async () => {
  const calls = [];
  const values = [0, 6, 12, 1];
  const result = await readFirmwareVersion("/drive/access_value", async (service, request) => {
    calls.push(request);
    return { opcode: 0, endpoint_id: request.endpoint_id, uint_value: values[calls.length - 1] };
  }, () => true);
  assert.deepEqual(result, { version: "0.6.12", unreleased: 1 });
  assert.deepEqual(calls.map((request) => request.endpoint_id), [10, 11, 12, 14]);
  assert.ok(calls.every((request) => request.opcode === 0 && request.data_type_specifier === 6));

  calls.length = 0;
  await assert.rejects(readFirmwareVersion("/drive/access_value", async (service, request) => {
    calls.push(request);
    return { opcode: 0, endpoint_id: request.endpoint_id, uint_value: 0 };
  }, () => calls.length < 1), /cancelled/);
  assert.equal(calls.length, 1);
  await assert.rejects(readFirmwareVersion("/drive/access_value", async () => ({
    opcode: 0, endpoint_id: 999, uint_value: 0,
  }), () => true), /does not match/);
});

test("firmware probe endpoint assumptions match every bundled Pro catalog", () => {
  for (const firmware of ["0.6.11", "0.6.11-1", "0.6.12", "0.6.12-1"]) {
    const endpoints = require(`../src/firmware/${firmware}-4.4.58.json`).endpoints;
    for (const [index, name] of ["fw_version_major", "fw_version_minor", "fw_version_revision", "fw_version_unreleased"].entries()) {
      assert.equal(endpoints[name].id, firmwareVersionEndpoints[index]);
      assert.equal(endpoints[name].type, "uint8");
      assert.equal(endpoints[name].access, "r");
    }
  }
});

test("preflights all target endpoints and uses each firmware's endpoint ID", () => {
  const targets = [
    { drive: "DRIVE 1", service: "/pitch/one/access_value", firmware: "new", hardware: "pro", endpoint: { id: 10, type: "float", access: "rw" } },
    { drive: "DRIVE 2", service: "/pitch/two/access_value", firmware: "old", hardware: "pro", endpoint: { id: 20, type: "float", access: "rw" } },
  ];
  const plan = planConfigurationWrites(targets, "axis0.config.test", "float", "1.1", "pro");
  assert.deepEqual(plan.map(({ request }) => request.endpoint_id), [10, 20]);
  assert.equal(plan[1].request.float_value, Math.fround(1.1));
  assert.throws(() => planConfigurationWrites([targets[0], { ...targets[1], service: targets[0].service }], "x", "float", "1", "pro"), /multiple selected drives/);
  assert.throws(() => planConfigurationWrites([targets[0], { ...targets[1], endpoint: undefined }], "x", "float", "1", "pro"), /DRIVE 2.*unavailable/);
  assert.throws(() => planConfigurationWrites([{ ...targets[0], hardware: "other" }], "x", "float", "1", "pro"), /confirm ODrive Pro/);
  assert.throws(() => planConfigurationWrites([{ ...targets[0], service: "invalidPrefix" }], "x", "float", "1", "pro"), /valid drive prefix/);
  assert.throws(() => planConfigurationWrites([{ ...targets[0], endpoint: { id: 10, type: "uint8", access: "rw" } }], "x", "float", "1", "pro"), /different type/);
  assert.throws(() => planConfigurationWrites([{ ...targets[0], endpoint: { id: 10, type: "float", access: "r" } }], "x", "float", "1", "pro"), /read-only/);
  const reads = planConfigurationAccess(targets.map((target) => ({ ...target, endpoint: { ...target.endpoint, access: "r" } })), "x", "float", "read", "", "pro");
  assert.deepEqual(reads.map(({ request }) => [request.opcode, request.endpoint_id]), [[0, 10], [0, 20]]);
  assert.throws(() => planConfigurationAccess([{ ...targets[0], endpoint: { id: 10, type: "float", access: "w" } }], "x", "float", "read", "", "pro"), /not readable/);
});

test("developer simulation provides typed values and isolates writes by drive and endpoint", () => {
  const state = new Map();
  for (const [type, value] of [["bool", "true"], ["float", "1.1"], ["int32", "-42"], ["uint32", "4294967295"], ["uint16", "65535"], ["uint8", "255"]]) {
    const filler = simulateConfigurationAccess(state, "DRIVE 1", "config.x", type, "read", "");
    const otherDrive = simulateConfigurationAccess(state, "DRIVE 2", "config.x", type, "read", "");
    const otherEndpoint = simulateConfigurationAccess(state, "DRIVE 1", "config.other", type, "read", "");
    assert.doesNotThrow(() => valueRequest(1, type, "write", filler));
    const expected = type === "float" ? String(Math.fround(Number(value))) : value;
    assert.equal(simulateConfigurationAccess(state, "DRIVE 1", "config.x", type, "write", value), expected);
    assert.equal(simulateConfigurationAccess(state, "DRIVE 1", "config.x", type, "read", ""), expected);
    assert.equal(simulateConfigurationAccess(state, "DRIVE 2", "config.x", type, "read", ""), otherDrive);
    assert.equal(simulateConfigurationAccess(state, "DRIVE 1", "config.other", type, "read", ""), otherEndpoint);
  }
  assert.throws(() => simulateConfigurationAccess(state, "DRIVE 1", "config.x", "uint8", "write", "256"), /range/);
});

test("bulk writes stop on a mismatch or settings change and report partial results", async () => {
  const targets = [1, 2, 3].map((id) => ({
    drive: `DRIVE ${id}`, service: `/drive${id}/access_value`, firmware: "v", hardware: "pro",
    endpoint: { id, type: "uint8", access: "rw" },
  }));
  const plan = planConfigurationWrites(targets, "config.x", "uint8", "42", "pro");
  const calls = [];
  const result = await executeConfigurationWrites(plan, "uint8", async (service, request) => {
    calls.push(service);
    return { opcode: 1, endpoint_id: request.endpoint_id, uint_value: calls.length === 2 ? 41 : 42 };
  }, () => {}, () => {});
  assert.deepEqual(calls, [targets[0].service, targets[1].service]);
  assert.match(result, /Completed: DRIVE 1: 42/);
  assert.match(result, /DRIVE 2: readback 41 does not match 42/);
  assert.match(result, /remaining drives were not sent/i);

  calls.length = 0;
  const stopped = await executeConfigurationWrites(plan, "uint8", async (service, request) => {
    calls.push(service);
    return { opcode: 1, endpoint_id: request.endpoint_id, uint_value: 42 };
  }, (target) => {
    if (target.drive === "DRIVE 2") throw new Error("Controls changed");
  }, () => {});
  assert.deepEqual(calls, [targets[0].service]);
  assert.match(stopped, /DRIVE 2: Controls changed/);
  assert.match(stopped, /Remaining drives were not sent/);

  calls.length = 0;
  const failed = await executeConfigurationWrites(plan, "uint8", async (service) => {
    calls.push(service);
    throw new Error("service unavailable");
  }, () => {}, () => {});
  assert.deepEqual(calls, [targets[0].service]);
  assert.match(failed, /DRIVE 1: service unavailable/);
  assert.match(failed, /write may have taken effect/);
});
