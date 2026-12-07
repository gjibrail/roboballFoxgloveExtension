import { PanelExtensionContext } from "@foxglove/extension";
import { CSSProperties, ReactElement, useEffect, useMemo, useRef, useState } from "react";

import { AxisStateSelect } from "./AxisStateSelect";
import { endpointGroup, filterEndpointChoices } from "./odriveEndpointSearch";
import { configEndpoints, firmwareVersions, proHardware } from "./odriveFirmware";
import { panelFeedbackFontSize } from "./odriveNumber";
import {
  axisStateOptions,
  executeConfigurationWrites,
  isValueType,
  planConfigurationAccess,
  planConfigurationWrites,
  readFirmwareVersion,
  SimulatedConfiguration,
  simulateConfigurationAccess,
  ValueOperation,
  ValueType,
  valueRequest,
  valueResponse,
  TargetScope,
  targetIncludes,
} from "./odriveService";
import { statusTopic } from "./odriveTopics";

const rebootMessageType = "odrive_can/RebootMessage";
const rebootMessageDefinitions = new Map([
  [
    rebootMessageType,
    { name: rebootMessageType, definitions: [{ name: "action", type: "uint8" }] },
  ],
]);

export type ConfigurationReadDisplay = {
  drive: string;
  prefix: string;
  firmware: string;
  hardware: string;
  endpointName: string;
  type: ValueType;
  simulated: boolean;
  message: string;
};

type Props = {
  context: PanelExtensionContext;
  prefix: string;
  drive: string;
  manualMode: boolean;
  fontFamily: string;
  fontSize: number;
  firmware: string;
  hardware: string;
  active: boolean;
  saveAdvertisements: Map<string, number>;
  controlLocks: Set<string>;
  onFirmwareStatus: (drive: string, prefix: string, label: string, detail: string) => void;
  targetScope: TargetScope;
  targetBusy: boolean;
  onTargetScopeChange: (scope: TargetScope, operation: ValueOperation) => void;
  onAccessStart: () => void;
  onAccessFinish: () => void;
  simulatedConfiguration: SimulatedConfiguration;
  readDisplay?: ConfigurationReadDisplay;
  onReadUpdate: (result: ConfigurationReadDisplay) => void;
  targets: {
    drive: string;
    prefix: string;
    firmware: string;
    hardware: string;
    sameAxis: boolean;
  }[];
  onFirmwareChange: (value: string) => void;
  onHardwareChange: (value: string) => void;
};

export function ODriveControls(props: Props): ReactElement {
  const { context, prefix, drive, manualMode, firmware, hardware, controlLocks, onFirmwareStatus } =
    props;
  const [axisState, setAxisState] = useState("1");
  const [endpointName, setEndpointName] = useState("");
  const [group, setGroup] = useState("");
  const [search, setSearch] = useState("");
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [advertisedTopic, setAdvertisedTopic] = useState<string>();
  const [publishError, setPublishError] = useState<string>();
  const [operation, setOperation] = useState<ValueOperation>("read");
  const pendingRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const latest = useRef({ manualMode, active: props.active, targets: props.targets });
  useEffect(() => {
    latest.current = { manualMode, active: props.active, targets: props.targets };
  }, [manualMode, props.active, props.targets]);
  useEffect(() => {
    if (props.active && props.readDisplay && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [props.active, props.readDisplay]);
  const selectedAxisState = axisStateOptions.find((option) => String(option.value) === axisState);
  const endpoints = useMemo(() => configEndpoints(firmware, hardware), [firmware, hardware]);
  const endpoint = endpoints.find(([name]) => name === endpointName)?.[1];
  const searchResults = useMemo(
    () => filterEndpointChoices(endpoints, search),
    [endpoints, search],
  );
  const filteredEndpoints = useMemo(
    () => searchResults.endpoints.filter(([name]) => group === "" || endpointGroup(name) === group),
    [searchResults, group],
  );
  const endpointOptions = useMemo(
    () =>
      filteredEndpoints.map(([name, item]) => (
        <option key={name} value={name}>
          {name.slice(endpointGroup(name).length + 1)} - {endpointGroup(name)} ({item.id},{" "}
          {item.type})
        </option>
      )),
    [filteredEndpoints],
  );
  const accessService = statusTopic(prefix, "access_value");
  const stateService = statusTopic(prefix, "request_axis_state");
  const saveTopic = statusTopic(prefix, "reboot_message");
  const unavailable =
    manualMode ||
    !context.callService ||
    accessService === "invalidPrefix" ||
    accessService === "unconfigured";
  const controlStyle: CSSProperties = {
    boxSizing: "border-box",
    minWidth: 0,
    width: "100%",
    color: "#fff",
    background: "#283438",
    border: "1px solid #546e7a",
    borderRadius: "2px",
    font: "inherit",
  };
  const fontSize = panelFeedbackFontSize(props.fontSize);
  const sectionStyle: CSSProperties = {
    display: "grid",
    gap: "4px",
    padding: "4px",
    background: "#283438",
    borderRadius: "2px",
  };

  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let waitTimer: ReturnType<typeof setTimeout> | undefined;
    const report = (label: string, detail: string): void => {
      if (!cancelled) {
        onFirmwareStatus(drive, prefix, label, detail);
      }
    };
    if (manualMode) {
      report("FW DEV", "Firmware detection is disabled in developer mode.");
    } else if (accessService === "invalidPrefix" || accessService === "unconfigured") {
      report("FW ?", "Configure a valid drive prefix to query firmware.");
    } else {
      const start = (): void => {
        if (cancelled) {
          return;
        }
        if (!context.callService) {
          report("FW ?", "Firmware detection requires service calls; retrying.");
          retryTimer = setTimeout(start, 30000);
          return;
        }
        if (controlLocks.has(accessService)) {
          report("FW WAIT", "Waiting for another control request before querying firmware.");
          retryTimer = setTimeout(start, 1000);
          return;
        }
        controlLocks.add(accessService);
        report("FW ...", "Querying firmware via the ODrive value access service.");
        waitTimer = setTimeout(() => {
          report(
            "FW WAIT",
            "Firmware query is still waiting; the robot request may remain active.",
          );
        }, 10000);
        void readFirmwareVersion(
          accessService,
          async (service, request) => await context.callService!(service, request),
          () => !cancelled,
        )
          .then(({ version, unreleased }) => {
            report(
              `FW ${version}${unreleased !== 0 ? "*" : ""}`,
              `Firmware ${version} reported at ${new Date().toLocaleTimeString()}, unreleased flag ${unreleased}. This is the last reading, not live status; release suffix and custom builds are not identified. Verify the configuration map separately.`,
            );
          })
          .catch((error: unknown) => {
            report(
              "FW ERROR",
              `Firmware query failed: ${error instanceof Error ? error.message : String(error)}. Retrying in 30 seconds.`,
            );
            if (!cancelled) {
              retryTimer = setTimeout(start, 30000);
            }
          })
          .finally(() => {
            clearTimeout(waitTimer);
            controlLocks.delete(accessService);
          });
      };
      start();
    }
    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      clearTimeout(waitTimer);
    };
  }, [accessService, context, controlLocks, drive, manualMode, onFirmwareStatus, prefix]);

  useEffect(() => {
    setAdvertisedTopic(undefined);
    setPublishError(undefined);
    if (
      !props.active ||
      manualMode ||
      hardware !== proHardware ||
      saveTopic === "unconfigured" ||
      saveTopic === "invalidPrefix"
    ) {
      return;
    }
    if (!context.advertise || !context.publish || !context.unadvertise) {
      setPublishError("Save unavailable: publishing is not supported on this connection.");
      return;
    }
    try {
      const count = props.saveAdvertisements.get(saveTopic) ?? 0;
      if (count === 0) {
        context.advertise(saveTopic, rebootMessageType, { datatypes: rebootMessageDefinitions });
      }
      props.saveAdvertisements.set(saveTopic, count + 1);
      setAdvertisedTopic(saveTopic);
    } catch (error) {
      setPublishError(
        `Save advertise failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return;
    }
    return () => {
      const count = props.saveAdvertisements.get(saveTopic) ?? 0;
      if (count <= 1) {
        props.saveAdvertisements.delete(saveTopic);
        context.unadvertise?.(saveTopic);
      } else {
        props.saveAdvertisements.set(saveTopic, count - 1);
      }
    };
  }, [context, hardware, manualMode, props.active, props.saveAdvertisements, saveTopic]);

  async function call(
    service: string,
    request: unknown,
    describe: (response: unknown) => string,
  ): Promise<void> {
    if (pendingRef.current || unavailable || !context.callService) {
      return;
    }
    if (props.controlLocks.has(accessService)) {
      setMessage(`${drive}: another control request is in progress.`);
      return;
    }
    props.controlLocks.add(accessService);
    pendingRef.current = true;
    setPending(true);
    setMessage(`Waiting for ${service}...`);
    const timer = setTimeout(() => {
      setMessage(`Still waiting for ${service}; the request may remain active on the robot.`);
    }, 10000);
    try {
      const response = await context.callService(service, request);
      setMessage(`${service}: ${describe(response)}`);
    } catch (error) {
      setMessage(`Service error: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      clearTimeout(timer);
      props.controlLocks.delete(accessService);
      pendingRef.current = false;
      setPending(false);
    }
  }

  function requestAxisState(): void {
    const state = selectedAxisState;
    if (!state) {
      setMessage("Select a valid axis state.");
      return;
    }
    if (
      !window.confirm(
        `Request ${state.label} on ${drive} (${stateService})? This may move the robot.`,
      )
    ) {
      return;
    }
    void call(stateService, { axis_requested_state: state.value }, (response) => {
      if (typeof response !== "object" || response == undefined) {
        throw new Error("Invalid axis state response");
      }
      const result = response as Record<string, unknown>;
      if (
        ![result.axis_state, result.active_errors, result.procedure_result].every(
          (item) => typeof item === "number" && Number.isInteger(item) && item >= 0,
        )
      ) {
        throw new Error("Invalid axis state response");
      }
      return `Requested ${state.label}; reported state ${String(result.axis_state)}, procedure ${String(result.procedure_result)}, errors ${String(result.active_errors)}.`;
    });
  }

  function saveConfiguration(): void {
    if (
      manualMode ||
      hardware !== proHardware ||
      pendingRef.current ||
      advertisedTopic !== saveTopic ||
      !context.publish
    ) {
      return;
    }
    if (props.controlLocks.has(accessService)) {
      setMessage(`${drive}: another control request is in progress.`);
      return;
    }
    if (
      !window.confirm(
        `Save configuration on ${drive} (${saveTopic})?\nThe drive must already be IDLE. Saving reboots it and interrupts operation. The request has no acknowledgement.`,
      )
    ) {
      return;
    }
    try {
      context.publish(saveTopic, { action: 1 });
      setMessage(`${saveTopic}: save request published; reboot and save are not confirmed.`);
    } catch (error) {
      setMessage(`Save publish failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  function accessValue(requestedOperation: ValueOperation): void {
    if (!endpoint || !isValueType(endpoint.type)) {
      setMessage("Select a supported configuration endpoint.");
      return;
    }
    if (requestedOperation === "write" && endpoint.access?.includes("w") !== true) {
      setMessage("This endpoint is read-only.");
      return;
    }
    if (requestedOperation === "write") {
      writeConfiguration(endpointName, endpoint.type);
      return;
    }
    readConfiguration(endpointName, endpoint.type);
  }

  function readConfiguration(endpointPath: string, type: ValueType): void {
    if (
      pendingRef.current ||
      props.targetScope === "none" ||
      (!manualMode && !context.callService)
    ) {
      return;
    }
    const selected = props.targets.filter((target, index) =>
      targetIncludes({
        scope: props.targetScope,
        isOwner: index === 0,
        sameAxis: target.sameAxis,
      }),
    );
    const services = selected.map((target) =>
      manualMode ? `simulated:${target.drive}` : statusTopic(target.prefix, "access_value"),
    );
    pendingRef.current = true;
    setPending(true);
    setMessage("");
    props.onAccessStart();
    void Promise.all(
      selected.map(async (target, index) => {
        const service = services[index]!;
        const display = (statusMessage: string): void => {
          props.onReadUpdate({
            drive: target.drive,
            prefix: target.prefix,
            firmware: target.firmware,
            hardware: target.hardware,
            endpointName: endpointPath,
            type,
            simulated: manualMode,
            message: statusMessage,
          });
        };
        display("Waiting...");
        let locked = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const [planned] = planConfigurationAccess(
            [
              {
                drive: target.drive,
                service,
                firmware: target.firmware,
                hardware: target.hardware,
                endpoint: configEndpoints(target.firmware, target.hardware).find(
                  ([name]) => name === endpointPath,
                )?.[1],
              },
            ],
            endpointPath,
            type,
            "read",
            "",
            proHardware,
          );
          if (!planned) {
            throw new Error("No configuration read was planned.");
          }
          if (!manualMode && services.filter((item) => item === service).length > 1) {
            throw new Error(`Multiple selected drives use ${service}.`);
          }
          if (!manualMode) {
            if (props.controlLocks.has(service)) {
              throw new Error("Another control request is in progress.");
            }
            props.controlLocks.add(service);
            locked = true;
          }
          if (latest.current.manualMode !== manualMode || !latest.current.active) {
            throw new Error("Controls or developer mode changed before the read.");
          }
          timer = setTimeout(() => {
            display("Still waiting; the robot request may remain active.");
          }, 10000);
          const result = manualMode
            ? simulateConfigurationAccess(
                props.simulatedConfiguration,
                target.drive,
                endpointPath,
                type,
                "read",
                "",
              )
            : valueResponse(
                await context.callService!(service, planned.request),
                planned.request.endpoint_id,
                type,
                "read",
              );
          display(result);
        } catch (error) {
          display(`Error: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
          clearTimeout(timer);
          if (locked) {
            props.controlLocks.delete(service);
          }
        }
      }),
    )
      .catch((error: unknown) => {
        setMessage(`Read failed: ${error instanceof Error ? error.message : String(error)}`);
      })
      .finally(() => {
        pendingRef.current = false;
        setPending(false);
        props.onAccessFinish();
      });
  }

  function writeConfiguration(
    endpointPath: string,
    type: Parameters<typeof valueRequest>[1],
  ): void {
    if (
      pendingRef.current ||
      props.targetScope === "none" ||
      (!manualMode && (unavailable || !context.callService))
    ) {
      return;
    }
    try {
      const selectedTargets = props.targets.filter((target, index) =>
        targetIncludes({
          scope: props.targetScope,
          isOwner: index === 0,
          sameAxis: target.sameAxis,
        }),
      );
      const plan = planConfigurationWrites(
        selectedTargets.map((target) => ({
          drive: target.drive,
          firmware: target.firmware,
          hardware: target.hardware,
          service: manualMode
            ? `simulated:${target.drive}`
            : statusTopic(target.prefix, "access_value"),
          endpoint: configEndpoints(target.firmware, target.hardware).find(
            ([name]) => name === endpointPath,
          )?.[1],
        })),
        endpointPath,
        type,
        value,
        proHardware,
      );
      const busy = manualMode
        ? undefined
        : plan.find(({ target }) => props.controlLocks.has(target.service));
      if (busy) {
        throw new Error(`${busy.target.drive}: another control request is in progress.`);
      }
      const targets = plan
        .map(
          ({ target, request }) =>
            `${target.drive}: ${target.service}, firmware ${target.firmware}, endpoint ${request.endpoint_id}`,
        )
        .join("\n");
      if (
        !window.confirm(
          manualMode
            ? `SIMULATION ONLY: write ${endpointPath} = ${value}?\n${targets}\nNo robot messages will be sent.`
            : `Write ${endpointPath} = ${value}?\n${targets}\nVerify each physical drive and firmware before proceeding.`,
        )
      ) {
        return;
      }
      if (!manualMode) {
        for (const { target } of plan) {
          props.controlLocks.add(target.service);
        }
      }
      pendingRef.current = true;
      setPending(true);
      props.onAccessStart();
      let timer: ReturnType<typeof setTimeout> | undefined;
      void executeConfigurationWrites(
        plan,
        type,
        async (service, request) => {
          if (manualMode) {
            const target = plan.find((item) => item.target.service === service)?.target;
            if (!target) {
              throw new Error("Simulated target not found.");
            }
            simulateConfigurationAccess(
              props.simulatedConfiguration,
              target.drive,
              endpointPath,
              type,
              "write",
              value,
            );
            return request;
          }
          return await context.callService!(service, request);
        },
        (target) => {
          const current = latest.current.targets.find((item) => item.drive === target.drive);
          if (
            latest.current.manualMode !== manualMode ||
            !latest.current.active ||
            !current ||
            (!manualMode && statusTopic(current.prefix, "access_value") !== target.service) ||
            current.firmware !== target.firmware ||
            current.hardware !== target.hardware
          ) {
            throw new Error("Controls or drive settings changed");
          }
        },
        (completed, target) => {
          clearTimeout(timer);
          const progress = `${completed.length > 0 ? `Completed: ${completed.join(", ")}. ` : ""}Waiting for ${target.drive}...`;
          setMessage(progress);
          timer = setTimeout(() => {
            setMessage(`${progress} The request may remain active on the robot.`);
          }, 10000);
        },
      )
        .then((result) => {
          setMessage(manualMode ? `SIMULATED: ${result}` : result);
        })
        .catch((error: unknown) => {
          setMessage(
            `Write failed: ${error instanceof Error ? error.message : String(error)}. Verify drives before retrying.`,
          );
        })
        .finally(() => {
          clearTimeout(timer);
          if (!manualMode) {
            for (const { target } of plan) {
              props.controlLocks.delete(target.service);
            }
          }
          pendingRef.current = false;
          setPending(false);
          props.onAccessFinish();
        });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <div
      ref={scrollRef}
      style={{
        flex: 1,
        overflow: "auto",
        background: "#151a1c",
        padding: "4px",
        fontFamily: props.fontFamily,
        fontSize,
      }}
    >
      <div style={{ display: "grid", gap: "4px" }}>
        {props.readDisplay && (
          <section aria-label={`${drive} read result`} role="status" style={sectionStyle}>
            <div style={{ color: "#78d1d6" }}>
              Last Read {props.readDisplay.simulated ? "(Simulated)" : "(Live)"}
            </div>
            <div style={{ overflowWrap: "anywhere" }}>
              {props.readDisplay.endpointName} ({props.readDisplay.type}):{" "}
              {props.readDisplay.message}
            </div>
          </section>
        )}
        {hardware !== proHardware && (
          <div>
            Saved hardware {hardware} is not supported. Verify this is an ODrive Pro before
            switching.
            <button
              type="button"
              style={controlStyle}
              disabled={pending}
              onClick={() => {
                if (
                  window.confirm(
                    `Use ODrive Pro 4.4.58 endpoint maps for ${drive}? Verify the physical drive first.`,
                  )
                ) {
                  props.onHardwareChange(proHardware);
                  setEndpointName("");
                  setValue("");
                }
              }}
            >
              Use ODrive Pro
            </button>
          </div>
        )}
        <section aria-label={`${drive} state and save`} style={sectionStyle}>
          <div style={{ color: "#78d1d6" }}>State &amp; Save</div>
          <AxisStateSelect
            drive={drive}
            controlStyle={controlStyle}
            value={axisState}
            onChange={setAxisState}
            disabled={pending}
          />
          <button
            style={controlStyle}
            type="button"
            disabled={unavailable || pending}
            onClick={requestAxisState}
          >
            Request State
          </button>
          <button
            style={controlStyle}
            type="button"
            disabled={
              manualMode || pending || hardware !== proHardware || advertisedTopic !== saveTopic
            }
            onClick={saveConfiguration}
          >
            Save &amp; Reboot
          </button>
          {publishError && <div role="alert">{publishError}</div>}
        </section>
        <section aria-label={`${drive} configuration editing`} style={sectionStyle}>
          <div style={{ color: "#78d1d6" }}>Configuration</div>
          <label>
            Firmware
            <select
              aria-label={`${drive} firmware`}
              style={controlStyle}
              value={firmware}
              disabled={pending}
              onChange={(event) => {
                props.onFirmwareChange(event.target.value);
                setGroup("");
                setEndpointName("");
                setValue("");
              }}
            >
              {firmwareVersions.map((version) => (
                <option key={version} value={version}>
                  {version}
                </option>
              ))}
            </select>
          </label>
          <label>
            Endpoint Filter
            <input
              aria-label={`${drive} endpoint filter`}
              style={controlStyle}
              value={search}
              disabled={pending || hardware !== proHardware}
              onChange={(event) => {
                const nextSearch = event.target.value;
                const nextGroups = filterEndpointChoices(endpoints, nextSearch).groups;
                setSearch(nextSearch);
                setGroup((current) =>
                  current !== "" && !nextGroups.includes(current) ? "" : current,
                );
                setEndpointName("");
                setValue("");
              }}
              placeholder="Name or endpoint ID"
            />
          </label>
          <label>
            Endpoint Group
            <select
              aria-label={`${drive} endpoint group`}
              style={controlStyle}
              value={group}
              disabled={pending || hardware !== proHardware}
              onChange={(event) => {
                setGroup(event.target.value);
                setEndpointName("");
                setValue("");
              }}
            >
              <option value="">All Groups</option>
              {searchResults.groups.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label>
            Endpoint
            <select
              aria-label={`${drive} endpoint`}
              style={controlStyle}
              value={endpointName}
              disabled={pending || hardware !== proHardware}
              onChange={(event) => {
                setEndpointName(event.target.value);
                setValue("");
              }}
            >
              <option value="" disabled>
                {filteredEndpoints.length === 0 ? "No matching endpoints" : "Select an endpoint"}
              </option>
              {endpointOptions}
            </select>
          </label>
          {endpoint && !isValueType(endpoint.type) && <div>Unsupported type: {endpoint.type}</div>}
          <label>
            Operation
            <select
              aria-label={`${drive} operation`}
              style={controlStyle}
              value={operation}
              disabled={pending}
              onChange={(event) => {
                const nextOperation = event.target.value === "write" ? "write" : "read";
                setOperation(nextOperation);
                if (nextOperation !== operation) {
                  props.onTargetScopeChange("none", nextOperation);
                }
              }}
            >
              <option value="read">Read</option>
              <option value="write">Write</option>
            </select>
          </label>
          <label>
            Value {endpoint ? `(${endpoint.type === "float" ? "float32" : endpoint.type})` : ""}
            {endpoint?.type === "bool" ? (
              <select
                aria-label={`${drive} value`}
                style={{ ...controlStyle, opacity: operation === "read" ? 0.5 : 1 }}
                value={value}
                disabled={
                  pending || operation !== "write" || endpoint.access?.includes("w") !== true
                }
                onChange={(event) => {
                  setValue(event.target.value);
                }}
              >
                <option value="">Select value</option>
                <option value="true">true</option>
                <option value="false">false</option>
              </select>
            ) : (
              <input
                aria-label={`${drive} value`}
                style={{ ...controlStyle, opacity: operation === "read" ? 0.5 : 1 }}
                value={value}
                disabled={
                  pending ||
                  operation !== "write" ||
                  !endpoint ||
                  !isValueType(endpoint.type) ||
                  endpoint.access?.includes("w") !== true
                }
                onChange={(event) => {
                  setValue(event.target.value);
                }}
              />
            )}
          </label>
          <label>
            Target
            <select
              aria-label={`${drive} target`}
              style={controlStyle}
              value={props.targetScope}
              disabled={pending || props.targetBusy}
              onChange={(event) => {
                const scope = event.target.value;
                if (scope === "none" || scope === "drive" || scope === "axis" || scope === "all") {
                  props.onTargetScopeChange(scope, operation);
                }
              }}
            >
              <option value="none">None</option>
              <option value="drive">This Drive</option>
              <option value="axis">Both Drives on This Axis</option>
              <option value="all">All Four Drives</option>
            </select>
          </label>
          <button
            style={controlStyle}
            type="button"
            disabled={
              (!manualMode && (!context.callService || (operation === "write" && unavailable))) ||
              pending ||
              !endpoint ||
              !isValueType(endpoint.type) ||
              props.targetScope === "none" ||
              props.targetBusy ||
              (operation === "write" && endpoint.access?.includes("w") !== true)
            }
            onClick={() => {
              accessValue(operation);
            }}
          >
            {operation === "read" ? "Read" : "Write"}
          </button>
        </section>
        {!manualMode && !context.callService ? (
          <div>Service calls unavailable on this connection.</div>
        ) : !manualMode &&
          (accessService === "invalidPrefix" || accessService === "unconfigured") ? (
          <div>Configure a valid drive prefix.</div>
        ) : undefined}
        <div role="status" style={{ overflowWrap: "anywhere" }}>
          {message}
        </div>
      </div>
    </div>
  );
}
