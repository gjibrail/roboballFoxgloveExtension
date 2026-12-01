import {
  CSSProperties,
  KeyboardEvent,
  ReactElement,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { axisStateOptions } from "./odriveService";

type Props = {
  drive: string;
  value: string;
  disabled: boolean;
  controlStyle: CSSProperties;
  onChange: (value: string) => void;
};

export function AxisStateSelect({
  drive,
  value,
  disabled,
  controlStyle,
  onChange,
}: Props): ReactElement {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef("");
  const searchTimer = useRef<ReturnType<typeof setTimeout>>();
  const listId = useId();
  const selectedIndex = Math.max(
    0,
    axisStateOptions.findIndex((option) => String(option.value) === value),
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    const closeOutside = (event: PointerEvent): void => {
      if (event.target instanceof Node && rootRef.current?.contains(event.target) !== true) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, [open]);

  useEffect(() => {
    if (disabled) {
      setOpen(false);
    }
  }, [disabled]);

  useEffect(
    () => () => {
      clearTimeout(searchTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!open || !listRef.current) {
      return;
    }
    const list = listRef.current;
    const option = list.children.item(activeIndex);
    if (option instanceof HTMLElement) {
      const top =
        option.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
      if (top < list.scrollTop) {
        list.scrollTop = top;
      } else if (top + option.offsetHeight > list.scrollTop + list.clientHeight) {
        list.scrollTop = top + option.offsetHeight - list.clientHeight;
      }
    }
  }, [activeIndex, open]);

  function choose(index: number): void {
    const option = axisStateOptions[index];
    if (option) {
      onChange(String(option.value));
      setOpen(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    if (event.key === "Escape" || event.key === "Tab") {
      setOpen(false);
      if (event.key === "Escape" && open) {
        event.preventDefault();
      }
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setActiveIndex(selectedIndex);
        setOpen(true);
      } else {
        const direction = event.key === "ArrowDown" ? 1 : -1;
        setActiveIndex((current) =>
          Math.max(0, Math.min(axisStateOptions.length - 1, current + direction)),
        );
      }
    } else if (open && (event.key === "Home" || event.key === "End")) {
      event.preventDefault();
      setActiveIndex(event.key === "Home" ? 0 : axisStateOptions.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) {
        choose(activeIndex);
      } else {
        setActiveIndex(selectedIndex);
        setOpen(true);
      }
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      searchRef.current += event.key.toUpperCase();
      clearTimeout(searchTimer.current);
      searchTimer.current = setTimeout(() => {
        searchRef.current = "";
      }, 700);
      const match = axisStateOptions.findIndex((option) =>
        option.label.startsWith(searchRef.current),
      );
      if (match >= 0) {
        setActiveIndex(match);
        setOpen(true);
      }
    }
  }

  return (
    <div ref={rootRef}>
      <div>Axis State</div>
      <button
        type="button"
        role="combobox"
        aria-label={`${drive} requested axis state`}
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${activeIndex}` : undefined}
        aria-haspopup="listbox"
        disabled={disabled}
        onKeyDown={onKeyDown}
        onClick={() => {
          setActiveIndex(selectedIndex);
          setOpen((current) => !current);
        }}
        style={{
          ...controlStyle,
          display: "flex",
          justifyContent: "space-between",
          textAlign: "left",
          gap: "4px",
        }}
      >
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {axisStateOptions[selectedIndex]?.label}
        </span>
        <span aria-hidden="true">{"\u25be"}</span>
      </button>
      {open && (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={`${drive} axis states`}
          style={{
            maxHeight: "180px",
            overflowY: "auto",
            border: "1px solid #546e7a",
            background: "#283438",
          }}
        >
          {axisStateOptions.map((option, index) => (
            <div
              key={option.value}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === selectedIndex}
              onMouseDown={(event) => {
                event.preventDefault();
              }}
              onClick={() => {
                choose(index);
              }}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "8px",
                padding: "2px 4px",
                background: index === activeIndex ? "#42575b" : "transparent",
                cursor: "pointer",
              }}
            >
              <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{option.label}</span>
              <span style={{ color: "#b0c5c8", fontSize: "0.85em", whiteSpace: "nowrap" }}>
                ({option.value})
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
