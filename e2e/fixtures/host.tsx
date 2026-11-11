import { StrictMode, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { createFillo, FilloProvider, FilloWorkspace, type FilloHandle } from "@/sdk";

const STUDENTS = [
  {
    id: "student-1",
    label: "James Carter",
    hint: "Age 6",
    values: {
      "client.full_name": "James Carter",
      "client.birth_date": "2020-03-14",
      "client.parent": "Anna Carter",
      "client.parent_phone": "+7 900 111-22-33",
      "client.phone": "+7 900 123-45-67",
      "client.consent": "true",
    },
  },
  {
    id: "student-2",
    label: "Maya Brooks",
    hint: "Age 7",
    values: {
      "client.full_name": "Maya Brooks",
      "client.birth_date": "2019-09-02",
      "client.parent": "Olivia Brooks",
      "client.parent_phone": "+7 900 444-55-66",
      "client.phone": "+7 900 765-43-21",
      "client.consent": "false",
    },
  },
];

const shortSchema = new URLSearchParams(window.location.search).get("schema") === "short";

const pickBySearch = new URLSearchParams(window.location.search).get("pick") === "search";

const fillo = createFillo({

  context: {
    schema: async () => ({
      kinds: [{ kind: "client", label: "Student", ...(pickBySearch ? { pick: "search" as const } : {}) }],
      keys: [
        { key: "client.full_name", kind: "client", label: "Full name", example: "J. Carter" },
        { key: "client.birth_date", kind: "client", label: "Date of birth", type: "date" as const, example: "14.03.2020" },
        ...(shortSchema
          ? []
          : [

              { key: "client.parent", kind: "client", label: "Full name", group: "Parent", example: "A. Carter" },
              { key: "client.parent_phone", kind: "client", label: "Phone", group: "Parent", example: "+7 900 111-22-33" },
            ]),
        { key: "client.phone", kind: "client", label: "Phone", example: "+7 900 000-00-00", sensitive: true },

        { key: "client.consent", kind: "client", label: "Consent", type: "boolean" as const, example: "yes" },
      ],
    }),
    list: async (kind: string, query?: { search?: string }) => ({
      items: STUDENTS.filter(
        (student) =>
          kind === "client" &&
          (!query?.search ||
            student.label.toLocaleLowerCase().includes(query.search.toLocaleLowerCase())),
      ).map(({ id, label, hint }) => ({ id, kind: "client", label, hint })),
    }),
    resolve: async (kind: string, id: string) =>
      kind === "client" ? (STUDENTS.find((student) => student.id === id)?.values ?? {}) : {},
  },
});

const params = new URLSearchParams(window.location.search);
const accent = params.get("accent") ?? undefined;

const locale = params.get("locale") === "en" ? "en" : "ru";
const radius = params.get("radius");
const scheme = params.get("scheme") === "light" ? "light" : "dark";

const elevation = params.get("elevation") === "flat" ? "flat" : undefined;

const accessParam = params.get("access");
const access = accessParam === "fill" || accessParam === "view" ? accessParam : "full";

const twoUp = params.get("instances") === "2";

const navParam = params.get("nav");
const nav = navParam === "top" || navParam === "none" ? navParam : "sidebar";

const screenParam = params.get("screen");
const screen =
  screenParam === "overview" || screenParam === "documents" || screenParam === "settings"
    ? screenParam
    : "templates";

function Host() {
  const fillo = useRef<FilloHandle>(null);

  const [student, setStudent] = useState(STUDENTS[0].id);
  const log = (line: string) => {
    const el = document.getElementById("events")!;
    el.textContent = `${line}\n${el.textContent ?? ""}`.split("\n").slice(0, 6).join("\n");
  };

  return (
    <>
      <div className="host-actions">
        <button
          className="host-button"
          type="button"
          onClick={async () => {
            const blob = await fillo.current?.render();
            log(blob ? `PDF built, ${Math.round(blob.size / 1024)} KB` : "Nothing to build");
          }}
        >
          Build document from CRM
        </button>
        <label className="host-student">
          Student:{" "}
          <select
            data-host-student
            value={student}
            onChange={(e) => setStudent(e.target.value)}
          >
            {STUDENTS.map((one) => (
              <option key={one.id} value={one.id}>
                {one.label}
              </option>
            ))}
          </select>
        </label>
        <pre id="events" data-host-events />
      </div>
      <FilloWorkspace
        ref={fillo}
        screen={screen}
        nav={nav}
        access={access}
        subjects={{ client: student }}
        theme={{ accent, radius: radius ? Number(radius) : undefined, scheme, elevation }}
        locale={locale}
        onDocumentRendered={(e) =>
          log(`onDocumentRendered: ${e.filename}, for ${e.subjects.client ?? "none"}`)
        }
        onTemplateSaved={(e) => log(`onTemplateSaved: version ${e.version}`)}
        onFieldChange={(e) => log(`onFieldChange: ${e.fieldId} = ${e.value}`)}
      />
    </>
  );
}

function TwoUp() {
  const first = useRef<FilloHandle>(null);
  const second = useRef<FilloHandle>(null);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, height: "78vh" }}>
      <div data-editor="first" style={{ minWidth: 0 }}>
        <FilloWorkspace
          ref={first}
          screen="templates"
          locale={locale}
          subjects={{ client: STUDENTS[0].id }}
        />
      </div>
      <div data-editor="second" style={{ minWidth: 0 }}>
        <FilloWorkspace
          ref={second}
          screen="templates"
          locale={locale}
          theme={{ scheme: "light" }}
          subjects={{ client: STUDENTS[1].id }}
        />
      </div>
    </div>
  );
}

createRoot(document.getElementById("fillo")!).render(
  <StrictMode>
    <FilloProvider client={fillo}>{twoUp ? <TwoUp /> : <Host />}</FilloProvider>
  </StrictMode>,
);
