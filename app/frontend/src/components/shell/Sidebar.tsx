/* The green sidebar: 256px, a woven kente-check texture, the Black Star brand,
 * "Navigation" and "Modules" sections, and a gold right edge on the active
 * item. Permanent from 1024px; an off-canvas temporary Drawer below it. */
import { useEffect, useState } from "react";
import { listLocalModels, PROVIDERS } from "../../lib/localai";
import { modelLabel } from "../../lib/ollama";
import Box from "@mui/material/Box";
import Drawer from "@mui/material/Drawer";
import { styled } from "@mui/material/styles";
import type { ReactNode } from "react";
import { NavLink } from "react-router";
import type { LlmStatus, User } from "../../api/types";
import LogoMark from "../LogoMark";

export const SIDEBAR_WIDTH = 256;
export const SIDEBAR_ID = "app-sidebar";

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

const Paper = styled("div")(({ theme }) => {
  const s = theme.palette.dhgh.sidebar;
  return {
    width: SIDEBAR_WIDTH,
    height: "100%",
    display: "flex",
    flexDirection: "column",
    backgroundColor: s.bg,
    backgroundImage: `repeating-linear-gradient(0deg, ${s.thread} 0 2px, transparent 2px 9px), repeating-linear-gradient(90deg, ${s.thread} 0 2px, transparent 2px 9px)`,
    color: s.text,
    borderRight: `1px solid ${s.border}`,
  };
});

const Brand = styled(NavLink)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: 24,
  textDecoration: "none",
  "&:hover": { textDecoration: "none" },
  "&:focus-visible": {
    outline: `2px solid ${theme.palette.dhgh.sidebar.accent}`,
    outlineOffset: -2,
  },
  "& .brand-icon": {
    width: 40,
    height: 40,
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    "& svg": { width: 40, height: 40 },
  },
  "& .brand-title": {
    display: "block",
    fontSize: 17,
    fontWeight: 900,
    letterSpacing: "-0.45px",
    lineHeight: 1.25,
    color: theme.palette.dhgh.sidebar.heading,
  },
  "& .brand-sub": {
    display: "block",
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: "2px",
    textTransform: "uppercase",
    color: theme.palette.dhgh.sidebar.accent,
  },
}));

const Nav = styled("nav")(({ theme }) => {
  const s = theme.palette.dhgh.sidebar;
  return {
    flex: 1,
    overflowY: "auto",
    paddingBottom: 24,
    scrollbarWidth: "thin",
    scrollbarColor: `${s.muted} transparent`,
    "& ul": { listStyle: "none", margin: 0, padding: 0 },
    "& .nav-label": {
      fontSize: 11,
      fontWeight: 700,
      letterSpacing: "2.2px",
      textTransform: "uppercase",
      color: s.muted,
      padding: "24px 24px 16px",
    },
    "& .nav-label ~ .nav-label": { paddingTop: 32 },
    "& a": {
      display: "flex",
      alignItems: "center",
      gap: 12,
      padding: "12px 24px",
      fontSize: 14,
      fontWeight: 500,
      color: s.text,
      textDecoration: "none",
      borderRight: "4px solid transparent",
      transition: "all 0.15s ease",
      "& svg": { width: 20, height: 20, flexShrink: 0 },
      "&:hover": {
        backgroundColor: s.hover,
        color: s.heading,
        textDecoration: "none",
      },
      "&:focus-visible": {
        outline: `2px solid ${s.accent}`,
        outlineOffset: -2,
      },
      '&[aria-current="page"]': {
        backgroundColor: s.active,
        color: s.heading,
        fontWeight: 600,
        borderRightColor: s.accent,
      },
    },
  };
});

const ModelCard = styled("div")(({ theme }) => {
  const s = theme.palette.dhgh.sidebar;
  return {
    margin: 16,
    padding: "12px 16px",
    borderRadius: 8,
    border: `1px solid ${s.border}`,
    backgroundColor: s.card,
    color: s.heading,
    display: "flex",
    flexDirection: "column",
    gap: 4,
    fontSize: 13,
    "& .model-eyebrow": {
      fontSize: 10,
      fontWeight: 700,
      letterSpacing: "3px",
      textTransform: "uppercase",
      color: s.accent,
    },
    "& .dot": {
      display: "inline-block",
      width: 8,
      height: 8,
      borderRadius: "50%",
      marginRight: 8,
      backgroundColor: s.dot,
    },
    "& .dot.is-off": { backgroundColor: theme.palette.dhgh.gh.red },
    "& small": { color: s.muted, fontSize: 12 },
  };
});

type Own = User["ai"];

/** Whether the learner's own model server answers, checked from the browser. */
function useOwnOnline(own: Own): boolean | null {
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => {
    if (!own) return;
    const ctrl = new AbortController();
    const check = () =>
      listLocalModels(own.provider, own.base_url, ctrl.signal)
        .then((models) =>
          setOnline(
            models.some((m) => m.name === own.model) || models.length > 0,
          ),
        )
        .catch((err: unknown) => {
          if (!(err instanceof DOMException)) setOnline(false);
        });
    void check();
    const t = window.setInterval(check, 60_000);
    return () => {
      ctrl.abort();
      window.clearInterval(t);
    };
  }, [own]);
  return online;
}

function SidebarBody({
  sections,
  llm,
  own,
  api,
  level,
  onNavigate,
}: {
  sections: NavSection[];
  llm: LlmStatus | null;
  own: Own;
  api?: ApiInfo;
  level: string;
  onNavigate: () => void;
}) {
  const ownOnline = useOwnOnline(own);
  const rawModel = llm?.settings?.default_model;
  const model = rawModel
    ? modelLabel(rawModel, llm?.models.find((m) => m.name === rawModel)?.family)
    : rawModel;
  return (
    <Paper>
      <Brand
        to="/"
        end
        onClick={onNavigate}
        aria-label="ShellMentor, dashboard"
      >
        <span className="brand-icon">
          <LogoMark size={40} />
        </span>
        <span>
          <span className="brand-title">ShellMentor</span>
          <span className="brand-sub">Cyber lab · AI mentor</span>
        </span>
      </Brand>
      <Nav aria-label="Main">
        {sections.map((section) => (
          <Box key={section.label} sx={{ display: "contents" }}>
            <div
              className="nav-label"
              id={`nav-${section.label.toLowerCase()}`}
            >
              {section.label}
            </div>
            <ul aria-labelledby={`nav-${section.label.toLowerCase()}`}>
              {section.items.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} end={item.end} onClick={onNavigate}>
                    {item.icon}
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </Box>
        ))}
      </Nav>
      {own ? (
        <ModelCard role="status">
          <span className="model-eyebrow">Your AI mentor</span>
          <span>
            <span
              className={`dot${ownOnline === false ? " is-off" : ""}`}
              aria-hidden="true"
            />
            {ownOnline === false
              ? `${PROVIDERS[own.provider].label} offline`
              : own.model}
          </span>
          <small>
            {PROVIDERS[own.provider].label} on your computer · {level} ·{" "}
            <NavLink
              to="/setup"
              onClick={onNavigate}
              style={{ color: "inherit" }}
            >
              change
            </NavLink>
          </small>
        </ModelCard>
      ) : api ? (
        <ModelCard role="status">
          <span className="model-eyebrow">Your AI mentor</span>
          <span>
            <span className="dot" aria-hidden="true" />
            {api.model}
          </span>
          <small>
            {api.label} · your API key · {level} ·{" "}
            <NavLink to="/setup" onClick={onNavigate} style={{ color: "inherit" }}>
              change
            </NavLink>
          </small>
        </ModelCard>
      ) : llm != null && !model ? (
        <ModelCard role="status">
          <span className="model-eyebrow">Your mentor</span>
          <span>
            <span className="dot" aria-hidden="true" />
            ShellMentor Guide
          </span>
          <small>
            Built in, no AI needed · {level} ·{" "}
            <NavLink to="/setup" onClick={onNavigate} style={{ color: "inherit" }}>
              connect your AI
            </NavLink>
          </small>
        </ModelCard>
      ) : (
        <ModelCard role="status">
          <span className="model-eyebrow">Local model</span>
          <span>
            <span
              className={`dot${llm?.reachable ? "" : " is-off"}`}
              aria-hidden="true"
            />
            {llm == null
              ? "Status unknown"
              : !llm.reachable
                ? "Model server offline"
                : model
                  ? model
                  : "No model chosen"}
          </span>
          <small>Nothing leaves this machine</small>
        </ModelCard>
      )}
    </Paper>
  );
}

type ApiInfo = User["api"];

interface SidebarProps {
  sections: NavSection[];
  llm: LlmStatus | null;
  own: Own;
  api?: ApiInfo;
  level: string;
  isDesktop: boolean;
  open: boolean;
  onClose: () => void;
}

export default function Sidebar({
  sections,
  llm,
  own,
  api,
  level,
  isDesktop,
  open,
  onClose,
}: SidebarProps) {
  if (isDesktop) {
    return (
      <Box
        component="aside"
        id={SIDEBAR_ID}
        sx={{
          position: "fixed",
          top: 0,
          left: 0,
          bottom: 0,
          width: SIDEBAR_WIDTH,
          zIndex: 100,
        }}
      >
        <SidebarBody
          sections={sections}
          llm={llm}
          own={own}
          api={api}
          level={level}
          onNavigate={() => undefined}
        />
      </Box>
    );
  }
  return (
    <Drawer
      variant="temporary"
      open={open}
      onClose={onClose}
      ModalProps={{ keepMounted: true }}
      slotProps={{
        paper: { sx: { width: SIDEBAR_WIDTH, border: 0, borderRadius: 0 } },
      }}
    >
      <Box component="aside" id={SIDEBAR_ID} sx={{ height: "100%" }}>
        <SidebarBody
          sections={sections}
          llm={llm}
          own={own}
          api={api}
          level={level}
          onNavigate={onClose}
        />
      </Box>
    </Drawer>
  );
}
