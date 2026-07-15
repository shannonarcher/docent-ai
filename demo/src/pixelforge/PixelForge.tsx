import * as React from "react";
import { Guidable } from "ai-joyride/react";
import { useAeroTagBus as useBus } from "../bus";
import { ToastProvider, useToast } from "./Toast";

type MenuKey =
  | "file"
  | "image"
  | "layer"
  | "select"
  | "filter"
  | null;
type SubMenuKey =
  | "image.adjustments"
  | "image.rotate"
  | "layer.mask"
  | "filter.blur"
  | "filter.sharpen"
  | "filter.noise"
  | "file.export"
  | null;
type DialogKey =
  | "exposure"
  | "levels"
  | "curves"
  | "hue_saturation"
  | "color_balance"
  | "color_range"
  | "gaussian_blur"
  | "unsharp_mask"
  | "reduce_noise"
  | null;

export function PixelForge() {
  return (
    <ToastProvider>
      <PixelForgeInner />
    </ToastProvider>
  );
}

function PixelForgeInner() {
  const bus = useBus();
  const toast = useToast();
  const [menu, setMenu] = React.useState<MenuKey>(null);
  const [sub, setSub] = React.useState<SubMenuKey>(null);
  const [dialog, setDialog] = React.useState<DialogKey>(null);

  const [layers, setLayers] = React.useState([
    { id: 1, name: "Background", blend: "Normal", opacity: 100, masked: false },
    { id: 2, name: "Adjustments", blend: "Normal", opacity: 100, masked: false },
  ]);
  const [activeLayerId, setActiveLayerId] = React.useState(2);
  const active = layers.find((l) => l.id === activeLayerId)!;
  const updateActive = (patch: Partial<typeof active>) => {
    setLayers((prev) =>
      prev.map((l) => (l.id === activeLayerId ? { ...l, ...patch } : l)),
    );
  };

  const [blendOpen, setBlendOpen] = React.useState(false);

  // Menu helpers
  const openMenu = (key: MenuKey) => {
    setMenu(key);
    setSub(null);
    if (key) bus.emit(`menu.${key}.opened`);
  };
  const openSub = (key: SubMenuKey) => {
    setSub(key);
    if (key) bus.emit(`menu.${key.replace(".", ".")}.opened`);
  };
  const closeAll = () => {
    setMenu(null);
    setSub(null);
  };

  // Fire an event + toast + close menus
  const fire = (event: string, label: string) => {
    bus.emit(event);
    toast.push(label);
    closeAll();
  };

  const openDialog = (key: DialogKey, event: string) => {
    bus.emit(event);
    setDialog(key);
    closeAll();
  };

  const applyDialog = (label: string) => {
    bus.emit("dialog.applied");
    toast.push(label);
    setDialog(null);
  };

  return (
    <div className="flex h-screen w-full flex-col bg-neutral-900 text-neutral-100">
      {/* Top menu bar */}
      <div className="flex h-9 items-center gap-1 border-b border-neutral-800 bg-neutral-900 px-2 text-xs">
        <span className="mr-3 font-semibold tracking-wide text-neutral-300">PixelForge</span>
        <MenuButton id="menu.file" label="File" open={menu === "file"} onClick={() => openMenu(menu === "file" ? null : "file")}>
          <MenuItem
            id="menu.file.export"
            label="Export ▸"
            onMouseEnter={() => openSub("file.export")}
          />
          {sub === "file.export" && (
            <SubMenu offset="right">
              <MenuItem
                id="menu.file.export.png"
                label="Export as PNG…"
                onClick={() => fire("export.png.done", "Exported as PNG")}
              />
              <MenuItem
                id="menu.file.export.jpg"
                label="Export as JPEG…"
                onClick={() => fire("export.jpg.done", "Exported as JPEG")}
              />
            </SubMenu>
          )}
          <Divider />
          <PlainItem label="Save" onClick={() => { toast.push("Saved"); closeAll(); }} />
          <PlainItem label="Close" onClick={closeAll} />
        </MenuButton>

        <MenuButton id="menu.image" label="Image" open={menu === "image"} onClick={() => openMenu(menu === "image" ? null : "image")}>
          <MenuItem
            id="menu.image.adjustments"
            label="Adjustments ▸"
            onMouseEnter={() => openSub("image.adjustments")}
          />
          {sub === "image.adjustments" && (
            <SubMenu offset="right">
              <MenuItem id="menu.image.adjustments.exposure" label="Exposure…" onClick={() => openDialog("exposure", "dialog.exposure.opened")} />
              <MenuItem id="menu.image.adjustments.levels" label="Levels…" onClick={() => openDialog("levels", "dialog.levels.opened")} />
              <MenuItem id="menu.image.adjustments.curves" label="Curves…" onClick={() => openDialog("curves", "dialog.curves.opened")} />
              <MenuItem id="menu.image.adjustments.hue_saturation" label="Hue/Saturation…" onClick={() => openDialog("hue_saturation", "dialog.hue_saturation.opened")} />
              <MenuItem id="menu.image.adjustments.color_balance" label="Color Balance…" onClick={() => openDialog("color_balance", "dialog.color_balance.opened")} />
            </SubMenu>
          )}
          <MenuItem
            id="menu.image.rotate"
            label="Image Rotation ▸"
            onMouseEnter={() => openSub("image.rotate")}
          />
          {sub === "image.rotate" && (
            <SubMenu offset="right">
              <MenuItem id="menu.image.rotate.90cw" label="90° Clockwise" onClick={() => fire("rotated.90cw", "Rotated 90° CW")} />
              <PlainItem label="90° Counter-clockwise" onClick={() => { toast.push("Rotated 90° CCW"); closeAll(); }} />
              <PlainItem label="180°" onClick={() => { toast.push("Rotated 180°"); closeAll(); }} />
            </SubMenu>
          )}
        </MenuButton>

        <MenuButton id="menu.layer" label="Layer" open={menu === "layer"} onClick={() => openMenu(menu === "layer" ? null : "layer")}>
          <MenuItem id="menu.layer.duplicate" label="Duplicate Layer" onClick={() => {
            setLayers((prev) => [...prev, { ...active, id: Date.now(), name: `${active.name} copy` }]);
            fire("layer.duplicated", "Layer duplicated");
          }} />
          <MenuItem id="menu.layer.delete" label="Delete Layer" onClick={() => {
            setLayers((prev) => prev.filter((l) => l.id !== activeLayerId));
            fire("layer.deleted", "Layer deleted");
          }} />
          <MenuItem
            id="menu.layer.mask"
            label="Layer Mask ▸"
            onMouseEnter={() => openSub("layer.mask")}
          />
          {sub === "layer.mask" && (
            <SubMenu offset="right">
              <MenuItem id="menu.layer.mask.reveal_all" label="Reveal All" onClick={() => {
                updateActive({ masked: true });
                fire("layer.mask.added", "Mask added to layer");
              }} />
              <PlainItem label="Hide All" onClick={() => {
                updateActive({ masked: true });
                fire("layer.mask.added", "Hide-all mask added");
              }} />
            </SubMenu>
          )}
        </MenuButton>

        <MenuButton id="menu.select" label="Select" open={menu === "select"} onClick={() => openMenu(menu === "select" ? null : "select")}>
          <MenuItem id="menu.select.subject" label="Subject" onClick={() => fire("select.subject.done", "Selected subject")} />
          <MenuItem id="menu.select.color_range" label="Color Range…" onClick={() => openDialog("color_range", "dialog.color_range.opened")} />
        </MenuButton>

        <MenuButton id="menu.filter" label="Filter" open={menu === "filter"} onClick={() => openMenu(menu === "filter" ? null : "filter")}>
          <MenuItem id="menu.filter.blur" label="Blur ▸" onMouseEnter={() => openSub("filter.blur")} />
          {sub === "filter.blur" && (
            <SubMenu offset="right">
              <MenuItem id="menu.filter.blur.gaussian" label="Gaussian Blur…" onClick={() => openDialog("gaussian_blur", "dialog.gaussian_blur.opened")} />
              <PlainItem label="Motion Blur…" onClick={() => { toast.push("Applied Motion Blur"); closeAll(); }} />
            </SubMenu>
          )}
          <MenuItem id="menu.filter.sharpen" label="Sharpen ▸" onMouseEnter={() => openSub("filter.sharpen")} />
          {sub === "filter.sharpen" && (
            <SubMenu offset="right">
              <MenuItem id="menu.filter.sharpen.unsharp_mask" label="Unsharp Mask…" onClick={() => openDialog("unsharp_mask", "dialog.unsharp_mask.opened")} />
              <PlainItem label="Smart Sharpen…" onClick={() => { toast.push("Applied Smart Sharpen"); closeAll(); }} />
            </SubMenu>
          )}
          <MenuItem id="menu.filter.noise" label="Noise ▸" onMouseEnter={() => openSub("filter.noise")} />
          {sub === "filter.noise" && (
            <SubMenu offset="right">
              <MenuItem id="menu.filter.noise.reduce" label="Reduce Noise…" onClick={() => openDialog("reduce_noise", "dialog.reduce_noise.opened")} />
              <PlainItem label="Add Noise…" onClick={() => { toast.push("Applied Add Noise"); closeAll(); }} />
            </SubMenu>
          )}
        </MenuButton>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left toolbar */}
        <div className="flex w-12 flex-col items-center gap-1 border-r border-neutral-800 bg-neutral-900 py-2">
          <ToolButton label="Move" />
          <ToolButton label="Marquee" />
          <ToolButton label="Lasso" />
          <Guidable
            as="span"
            id="tool.crop"
            description="Crop tool in the left toolbar."
            kind="click"
            completionEvent="tool.selected.crop"
          >
            <button
              onClick={() => {
                bus.emit("tool.selected.crop");
                toast.push("Crop tool selected");
              }}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-transparent text-xs text-neutral-300 hover:border-neutral-700 hover:bg-neutral-800"
              title="Crop"
            >
              ⌗
            </button>
          </Guidable>
          <ToolButton label="Brush" />
          <ToolButton label="Eraser" />
          <ToolButton label="Text" />
          <ToolButton label="Zoom" />
        </div>

        {/* Canvas */}
        <div className="relative flex flex-1 items-center justify-center bg-neutral-950 p-8">
          <div className="grid h-[70%] w-[70%] place-items-center rounded-md bg-[repeating-conic-gradient(#2a2a2a_0%_25%,#333_0%_50%)] bg-[length:24px_24px] text-neutral-400 shadow-lg">
            <div className="rounded-md bg-neutral-800/70 px-3 py-1 text-xs">Canvas (mock)</div>
          </div>
        </div>

        {/* Right panel */}
        <div className="flex w-72 flex-col border-l border-neutral-800 bg-neutral-900 text-xs">
          <div className="border-b border-neutral-800 px-3 py-2 font-semibold tracking-wide text-neutral-300">
            Layers
          </div>

          <div className="space-y-2 border-b border-neutral-800 px-3 py-2">
            <div className="flex items-center justify-between">
              <span className="text-neutral-400">Blend</span>
              <Guidable
                as="span"
                id="layer.panel.blend_mode"
                description="Blend mode dropdown at the top of the Layers panel."
                kind="select"
                completionEvent="layer.panel.blend_mode.opened"
              >
                <div className="relative">
                  <button
                    onClick={() => {
                      setBlendOpen((v) => !v);
                      bus.emit("layer.panel.blend_mode.opened");
                    }}
                    className="rounded-md border border-neutral-700 bg-neutral-800 px-2 py-1 text-neutral-200"
                  >
                    {active.blend} ▾
                  </button>
                  {blendOpen && (
                    <div className="absolute right-0 z-20 mt-1 w-40 overflow-hidden rounded-md border border-neutral-700 bg-neutral-800 shadow-xl">
                      {(["Normal", "Multiply", "Screen", "Overlay", "Soft Light"] as const).map((m) => {
                        const inner = (
                          <button
                            onClick={() => {
                              updateActive({ blend: m });
                              setBlendOpen(false);
                              bus.emit("layer.blend_mode.set", m);
                              toast.push(`Blend mode: ${m}`);
                            }}
                            className={`block w-full px-2 py-1 text-left hover:bg-neutral-700 ${
                              m === active.blend ? "text-emerald-300" : "text-neutral-200"
                            }`}
                          >
                            {m}
                          </button>
                        );
                        if (m === "Multiply") {
                          return (
                            <Guidable
                              key={m}
                              as="div"
                              id="layer.panel.blend_mode.multiply"
                              description="Multiply option in the blend mode dropdown."
                              kind="click"
                              completionEvent="layer.blend_mode.set"
                            >
                              {inner}
                            </Guidable>
                          );
                        }
                        if (m === "Screen") {
                          return (
                            <Guidable
                              key={m}
                              as="div"
                              id="layer.panel.blend_mode.screen"
                              description="Screen option in the blend mode dropdown."
                              kind="click"
                              completionEvent="layer.blend_mode.set"
                            >
                              {inner}
                            </Guidable>
                          );
                        }
                        return <React.Fragment key={m}>{inner}</React.Fragment>;
                      })}
                    </div>
                  )}
                </div>
              </Guidable>
            </div>
            <div>
              <div className="mb-1 text-neutral-400">Opacity {active.opacity}%</div>
              <Guidable
                as="div"
                id="layer.panel.opacity"
                description="Opacity slider in the Layers panel."
                kind="type"
                completionEvent="layer.opacity.changed"
              >
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={active.opacity}
                  onChange={(e) => {
                    updateActive({ opacity: Number(e.target.value) });
                    bus.emit("layer.opacity.changed");
                  }}
                  className="w-full"
                />
              </Guidable>
            </div>
          </div>

          <ul className="flex-1 space-y-1 overflow-y-auto px-2 py-2">
            {layers.slice().reverse().map((l) => (
              <li
                key={l.id}
                onClick={() => setActiveLayerId(l.id)}
                className={`cursor-pointer rounded-md border px-2 py-1.5 ${
                  l.id === activeLayerId
                    ? "border-emerald-400/40 bg-neutral-800"
                    : "border-neutral-800 hover:bg-neutral-800/60"
                }`}
              >
                <div className="flex items-center justify-between text-neutral-200">
                  <span>{l.name}</span>
                  <span className="text-neutral-500">{l.blend} · {l.opacity}%</span>
                </div>
                {l.masked && <div className="mt-0.5 text-[10px] text-emerald-300">mask</div>}
              </li>
            ))}
          </ul>

          <div className="border-t border-neutral-800 p-2">
            <Guidable
              as="span"
              id="layer.panel.mask_button"
              description="Add Mask button at the bottom of the Layers panel."
              kind="click"
              completionEvent="layer.mask.added"
            >
              <button
                onClick={() => {
                  updateActive({ masked: true });
                  bus.emit("layer.mask.added");
                  toast.push("Mask added");
                }}
                className="w-full rounded-md border border-neutral-700 bg-neutral-800 px-2 py-1.5 text-neutral-200 hover:bg-neutral-700"
              >
                Add Mask
              </button>
            </Guidable>
          </div>
        </div>
      </div>

      {dialog && <AdjustmentDialog dialog={dialog} onApply={applyDialog} onCancel={() => { bus.emit("dialog.cancelled"); setDialog(null); }} />}
      {menu && <div className="fixed inset-0 z-0" onClick={closeAll} />}
    </div>
  );
}

function MenuButton({
  id,
  label,
  open,
  onClick,
  children,
}: {
  id: string;
  label: string;
  open: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <Guidable as="span" id={id} description={`The ${label} menu in the top menu bar.`} kind="click" completionEvent={`${id}.opened`}>
        <button
          onClick={onClick}
          className={`rounded-md px-2 py-1 hover:bg-neutral-800 ${open ? "bg-neutral-800 text-white" : "text-neutral-200"}`}
        >
          {label}
        </button>
      </Guidable>
      {open && (
        <div className="absolute left-0 z-10 mt-1 w-56 overflow-visible rounded-md border border-neutral-700 bg-neutral-900 py-1 shadow-2xl">
          {children}
        </div>
      )}
    </div>
  );
}

function MenuItem({
  id,
  label,
  onClick,
  onMouseEnter,
}: {
  id: string;
  label: string;
  onClick?: () => void;
  onMouseEnter?: () => void;
}) {
  // Combined activator: hover OR click opens submenus / triggers items.
  const activate = () => {
    onMouseEnter?.();
    onClick?.();
  };
  return (
    <Guidable as="div" id={id} description={`${label} menu item.`} kind="click">
      <button
        onClick={activate}
        onMouseEnter={onMouseEnter}
        className="block w-full px-3 py-1.5 text-left text-neutral-200 hover:bg-neutral-800"
      >
        {label}
      </button>
    </Guidable>
  );
}

function PlainItem({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="block w-full px-3 py-1.5 text-left text-neutral-400 hover:bg-neutral-800">
      {label}
    </button>
  );
}

function Divider() {
  return <div className="my-1 border-t border-neutral-800" />;
}

function SubMenu({ children }: { offset?: "right"; children: React.ReactNode }) {
  return (
    <div className="absolute left-full top-0 z-20 ml-0 w-56 overflow-visible rounded-md border border-neutral-700 bg-neutral-900 py-1 shadow-2xl">
      {children}
    </div>
  );
}

function ToolButton({ label }: { label: string }) {
  return (
    <button
      className="flex h-9 w-9 items-center justify-center rounded-md border border-transparent text-xs text-neutral-500 hover:border-neutral-700 hover:bg-neutral-800"
      title={label}
    >
      {label.charAt(0)}
    </button>
  );
}

function AdjustmentDialog({
  dialog,
  onApply,
  onCancel,
}: {
  dialog: NonNullable<DialogKey>;
  onApply: (label: string) => void;
  onCancel: () => void;
}) {
  const bus = useBus();
  const title =
    dialog === "exposure"
      ? "Exposure"
      : dialog === "levels"
        ? "Levels"
        : dialog === "curves"
          ? "Curves"
          : dialog === "hue_saturation"
            ? "Hue / Saturation"
            : dialog === "color_balance"
              ? "Color Balance"
              : dialog === "color_range"
                ? "Color Range"
                : dialog === "gaussian_blur"
                  ? "Gaussian Blur"
                  : dialog === "unsharp_mask"
                    ? "Unsharp Mask"
                    : "Reduce Noise";

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-6">
      <div className="w-full max-w-md rounded-md border border-neutral-700 bg-neutral-900 p-4 shadow-2xl">
        <div className="mb-3 text-sm font-semibold text-neutral-200">{title}</div>

        {dialog === "exposure" && (
          <Guidable
            as="div"
            id="dialog.exposure.stops"
            description="Exposure (stops) slider in the Exposure dialog."
            kind="type"
            completionEvent="dialog.exposure.stops.changed"
          >
            <SliderRow label="Exposure (stops)" min={-3} max={3} step={0.1} onInput={() => bus.emit("dialog.exposure.stops.changed")} />
          </Guidable>
        )}
        {dialog === "hue_saturation" && (
          <>
            <SliderRow label="Hue" min={-180} max={180} />
            <Guidable
              as="div"
              id="dialog.hue_saturation.saturation"
              description="Saturation slider in the Hue/Saturation dialog."
              kind="type"
              completionEvent="dialog.hue_saturation.saturation.changed"
            >
              <SliderRow label="Saturation" min={-100} max={100} onInput={() => bus.emit("dialog.hue_saturation.saturation.changed")} />
            </Guidable>
            <SliderRow label="Lightness" min={-100} max={100} />
          </>
        )}
        {(dialog === "levels" || dialog === "curves") && (
          <>
            <SliderRow label="Shadows" min={0} max={255} />
            <SliderRow label="Midtones" min={0} max={255} />
            <SliderRow label="Highlights" min={0} max={255} />
          </>
        )}
        {(dialog === "gaussian_blur" || dialog === "unsharp_mask" || dialog === "reduce_noise") && (
          <>
            <SliderRow label={dialog === "gaussian_blur" ? "Radius" : dialog === "unsharp_mask" ? "Amount" : "Strength"} min={0} max={100} />
            {dialog !== "reduce_noise" && <SliderRow label="Threshold" min={0} max={255} />}
          </>
        )}
        {dialog === "color_balance" && (
          <>
            <SliderRow label="Cyan ↔ Red" min={-100} max={100} />
            <SliderRow label="Magenta ↔ Green" min={-100} max={100} />
            <SliderRow label="Yellow ↔ Blue" min={-100} max={100} />
          </>
        )}
        {dialog === "color_range" && <div className="text-xs text-neutral-400">Sample a color to build a selection. (mock)</div>}

        <div className="mt-4 flex justify-end gap-2">
          <Guidable
            as="span"
            id="dialog.cancel"
            description="Cancel button on any adjustment/filter dialog."
            kind="click"
            completionEvent="dialog.cancelled"
          >
            <button onClick={onCancel} className="rounded-md border border-neutral-700 px-3 py-1.5 text-xs text-neutral-300 hover:bg-neutral-800">
              Cancel
            </button>
          </Guidable>
          <Guidable
            as="span"
            id="dialog.apply"
            description="Apply button on any adjustment/filter dialog."
            kind="click"
            completionEvent="dialog.applied"
          >
            <button
              onClick={() => onApply(`Applied ${title}`)}
              className="rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-medium text-neutral-900 hover:bg-emerald-400"
            >
              Apply
            </button>
          </Guidable>
        </div>
      </div>
    </div>
  );
}

function SliderRow({
  label,
  min,
  max,
  step,
  onInput,
}: {
  label: string;
  min: number;
  max: number;
  step?: number;
  onInput?: () => void;
}) {
  const [v, setV] = React.useState((min + max) / 2);
  return (
    <label className="mb-3 block text-xs">
      <div className="mb-1 flex items-center justify-between text-neutral-400">
        <span>{label}</span>
        <span className="text-neutral-500">{v}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step ?? 1}
        value={v}
        onChange={(e) => {
          setV(Number(e.target.value));
          onInput?.();
        }}
        className="w-full"
      />
    </label>
  );
}
