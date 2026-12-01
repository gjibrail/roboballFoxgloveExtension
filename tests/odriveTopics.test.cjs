const assert = require("node:assert/strict");
const { test } = require("node:test");
const { migrateLegacyTopic, statusTopic } = require("../src/odriveTopics.ts");

test("migrates standard saved controller topics while retaining custom paths", () => {
  assert.deepEqual(migrateLegacyTopic("/custom/odrv/controller_status"), {
    prefix: "/custom/odrv",
  });
  assert.deepEqual(migrateLegacyTopic("/controller_status"), { prefix: "/" });
  assert.deepEqual(migrateLegacyTopic(""), { prefix: "" });
  assert.deepEqual(migrateLegacyTopic("/custom/odrv/controller_status.nested"), {
    prefix: "/custom/odrv",
    legacyControllerPath: "/custom/odrv/controller_status.nested",
  });
  assert.deepEqual(migrateLegacyTopic("/custom/topic.field"), {
    prefix: "",
    legacyControllerPath: "/custom/topic.field",
  });
});

test("builds both status topics and rejects invalid or blank prefixes", () => {
  assert.equal(statusTopic(" /roll/odrv1/ ", "controller_status"), "/roll/odrv1/controller_status");
  assert.equal(statusTopic("/roll/odrv1", "odrive_status"), "/roll/odrv1/odrive_status");
  assert.equal(statusTopic("/roll/odrv1", "odrive_status_advanced"), "/roll/odrv1/odrive_status_advanced");
  assert.equal(statusTopic("/roll/odrv1", "access_value"), "/roll/odrv1/access_value");
  assert.equal(statusTopic("/roll/odrv1", "request_axis_state"), "/roll/odrv1/request_axis_state");
  assert.equal(statusTopic("/roll/odrv1", "reboot_message"), "/roll/odrv1/reboot_message");
  assert.equal(statusTopic("/", "odrive_status"), "/odrive_status");
  assert.equal(statusTopic("", "controller_status"), "unconfigured");
  for (const prefix of ["roll/odrv1", "/roll//odrv1", "/roll/odrv1.field", "/roll /odrv1"]) {
    assert.equal(statusTopic(prefix, "controller_status"), "invalidPrefix");
  }
});
