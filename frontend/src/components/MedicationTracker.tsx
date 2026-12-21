
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Pill,
  Plus,
  Search,
  Trash2,
  Pencil,
  CheckCircle2,
  Clock,
  CalendarDays,
  X,
  ClipboardList,
} from "lucide-react";

type Medication = {
  id: number;
  name: string;
  dosage: string;
  frequency: string;
  startDate: string;
  notes: string;
  takenDates: string[];
  taken?: boolean;
};

type FilterType = "All" | "Taken today" | "Not taken today";

const STORAGE_KEY = "mediassist-medications";

const getToday = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const loadMedications = (): Medication[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];

    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];

    return parsed.map((item: Record<string, unknown>) => ({
      id: Number(item.id) || Date.now() + Math.random(),
      name: String(item.name || ""),
      dosage: String(item.dosage || ""),
      frequency: String(item.frequency || "Once daily"),
      startDate: String(item.startDate || getToday()),
      notes: String(item.notes || ""),
      takenDates: Array.isArray(item.takenDates)
        ? item.takenDates.filter(
            (date): date is string => typeof date === "string"
          )
        : item.taken === true
          ? [getToday()]
          : [],
    }));
  } catch {
    return [];
  }
};

const emptyForm = {
  name: "",
  dosage: "",
  frequency: "Once daily",
  startDate: getToday(),
  notes: "",
};

function MedicationTracker() {
  const [medications, setMedications] =
    useState<Medication[]>(loadMedications);

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("All");
  const [formError, setFormError] = useState("");

  const today = getToday();

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(medications));
  }, [medications]);

  const takenTodayCount = medications.filter((item) =>
    item.takenDates.includes(today)
  ).length;

  const notTakenTodayCount = medications.length - takenTodayCount;

  const filteredMedications = useMemo(() => {
    const query = search.trim().toLowerCase();

    return medications
      .filter((item) => {
        const matchesSearch =
          item.name.toLowerCase().includes(query) ||
          item.dosage.toLowerCase().includes(query);

        const isTaken = item.takenDates.includes(today);

        const matchesFilter =
          filter === "All" ||
          (filter === "Taken today" && isTaken) ||
          (filter === "Not taken today" && !isTaken);

        return matchesSearch && matchesFilter;
      })
      .sort((a, b) => b.id - a.id);
  }, [medications, search, filter, today]);

  const updateField = (
    field: keyof typeof emptyForm,
    value: string
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setFormError("");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");

    if (!form.name.trim() || !form.dosage.trim()) {
      setFormError("Please enter the medication name and dosage.");
      return;
    }

    if (!form.startDate) {
      setFormError("Please select a start date.");
      return;
    }

    if (editingId !== null) {
      setMedications((previous) =>
        previous.map((item) =>
          item.id === editingId
            ? {
                ...item,
                name: form.name.trim(),
                dosage: form.dosage.trim(),
                frequency: form.frequency,
                startDate: form.startDate,
                notes: form.notes.trim(),
              }
            : item
        )
      );
    } else {
      const newMedication: Medication = {
        id: Date.now(),
        name: form.name.trim(),
        dosage: form.dosage.trim(),
        frequency: form.frequency,
        startDate: form.startDate,
        notes: form.notes.trim(),
        takenDates: [],
      };

      setMedications((previous) => [newMedication, ...previous]);
    }

    resetForm();
  };

  const editMedication = (item: Medication) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      dosage: item.dosage,
      frequency: item.frequency,
      startDate: item.startDate,
      notes: item.notes,
    });
    setFormError("");

    document
      .getElementById("medication-form")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const deleteMedication = (id: number) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this medication entry?"
    );

    if (!confirmed) return;

    setMedications((previous) =>
      previous.filter((item) => item.id !== id)
    );

    if (editingId === id) resetForm();
  };

  const toggleTakenToday = (id: number) => {
    setMedications((previous) =>
      previous.map((item) => {
        if (item.id !== id) return item;

        const alreadyTaken = item.takenDates.includes(today);

        return {
          ...item,
          takenDates: alreadyTaken
            ? item.takenDates.filter((date) => date !== today)
            : [...item.takenDates, today],
        };
      })
    );
  };

  const formatDate = (dateValue: string) => {
    const date = new Date(`${dateValue}T12:00:00`);

    if (Number.isNaN(date.getTime())) return dateValue;

    return date.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="secondary-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <Pill size={14} />
            MEDICATION MANAGEMENT
          </div>
          <h1>Medication tracker.</h1>
          <p>
            Organize your medication details and record your daily
            tracking status.
          </p>
        </div>

        <div className="heading-icon">
          <Pill size={27} />
        </div>
      </div>

      {/* SUMMARY */}
      <div className="overview-stats">
        <div className="overview-card">
          <div className="stat-icon blue">
            <Pill size={21} />
          </div>
          <span>Total medications</span>
          <strong>{medications.length}</strong>
          <small>Saved medication entries</small>
        </div>

        <div className="overview-card">
          <div className="stat-icon green">
            <CheckCircle2 size={21} />
          </div>
          <span>Marked as taken today</span>
          <strong>{takenTodayCount}</strong>
          <small>Entries marked for today</small>
        </div>

        <div className="overview-card">
          <div className="stat-icon orange">
            <Clock size={21} />
          </div>
          <span>Not marked today</span>
          <strong>{notTakenTodayCount}</strong>
          <small>Entries not yet marked</small>
        </div>
      </div>

      {/* ADD / EDIT FORM */}
      <div
        className="dashboard-card"
        id="medication-form"
        style={{ marginTop: "24px" }}
      >
        <div className="section-heading">
          <div>
            <h2>
              {editingId !== null
                ? "Edit medication"
                : "Add medication"}
            </h2>
            <p>
              Enter the details exactly as provided by your
              healthcare professional.
            </p>
          </div>

          {editingId !== null && (
            <button
              type="button"
              className="text-action"
              onClick={resetForm}
            >
              <X size={15} />
              Cancel edit
            </button>
          )}
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            Medication name
            <input
              type="text"
              value={form.name}
              onChange={(event) =>
                updateField("name", event.target.value)
              }
              placeholder="Enter medication name"
              maxLength={100}
              required
            />
          </label>

          <label>
            Dosage
            <input
              type="text"
              value={form.dosage}
              onChange={(event) =>
                updateField("dosage", event.target.value)
              }
              placeholder="Example: 500 mg"
              maxLength={100}
              required
            />
          </label>

          <label>
            Frequency
            <select
              value={form.frequency}
              onChange={(event) =>
                updateField("frequency", event.target.value)
              }
            >
              <option>Once daily</option>
              <option>Twice daily</option>
              <option>Three times daily</option>
              <option>Every morning</option>
              <option>Every evening</option>
              <option>Weekly</option>
              <option>As directed by clinician</option>
              <option>Other / not specified</option>
            </select>
          </label>

          <label>
            Start date
            <input
              type="date"
              value={form.startDate}
              onChange={(event) =>
                updateField("startDate", event.target.value)
              }
              required
            />
          </label>

          <label>
            Notes (optional)
            <textarea
              value={form.notes}
              onChange={(event) =>
                updateField("notes", event.target.value)
              }
              placeholder="Additional notes for your reference"
              rows={3}
              maxLength={500}
            />
          </label>

          {formError && (
            <p className="auth-error">{formError}</p>
          )}

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button type="submit" className="primary-button">
              {editingId !== null ? (
                <Pencil size={17} />
              ) : (
                <Plus size={17} />
              )}
              {editingId !== null
                ? "Save changes"
                : "Add medication"}
            </button>

            {editingId !== null && (
              <button
                type="button"
                className="text-action"
                onClick={resetForm}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {/* MEDICATION LIST */}
      <div className="dashboard-card" style={{ marginTop: "24px" }}>
        <div className="section-heading">
          <div>
            <h2>Your medications</h2>
            <p>
              {filteredMedications.length} of {medications.length}{" "}
              medication entries shown.
            </p>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "12px",
            flexWrap: "wrap",
            marginBottom: "20px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              flex: "1 1 220px",
              border: "1px solid var(--border-color, #e2e8f0)",
              borderRadius: "10px",
              padding: "0 12px",
            }}
          >
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search medications..."
              aria-label="Search medications"
              style={{
                border: "none",
                outline: "none",
                width: "100%",
                padding: "12px 0",
                background: "transparent",
              }}
            />
          </div>

          <select
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value as FilterType)
            }
            aria-label="Filter medications"
            style={{
              minWidth: "170px",
              padding: "10px",
              borderRadius: "10px",
            }}
          >
            <option>All</option>
            <option>Taken today</option>
            <option>Not taken today</option>
          </select>
        </div>

        {filteredMedications.length > 0 ? (
          <div className="history-list">
            {filteredMedications.map((item) => {
              const takenToday = item.takenDates.includes(today);

              return (
                <div
                  className="activity-row"
                  key={item.id}
                  style={{
                    alignItems: "flex-start",
                    gap: "14px",
                    flexWrap: "wrap",
                  }}
                >
                  <div className="activity-icon">
                    <Pill size={18} />
                  </div>

                  <div
                    className="history-conversation-info"
                    style={{ flex: "1 1 220px" }}
                  >
                    <strong>{item.name}</strong>

                    <p>
                      <strong>Dosage:</strong> {item.dosage}
                    </p>

                    <p>
                      <strong>Frequency:</strong> {item.frequency}
                    </p>

                    <p>
                      <CalendarDays
                        size={14}
                        style={{
                          display: "inline",
                          verticalAlign: "middle",
                        }}
                      />{" "}
                      Started {formatDate(item.startDate)}
                    </p>

                    {item.notes && <p>{item.notes}</p>}

                    <p
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        marginTop: "8px",
                      }}
                    >
                      {takenToday ? (
                        <CheckCircle2 size={15} />
                      ) : (
                        <Clock size={15} />
                      )}
                      <strong>
                        {takenToday
                          ? "Marked as taken today"
                          : "Not marked as taken today"}
                      </strong>
                    </p>

                    <button
                      type="button"
                      className="text-action"
                      onClick={() => toggleTakenToday(item.id)}
                      style={{ marginTop: "8px" }}
                    >
                      {takenToday
                        ? "Undo today's entry"
                        : "Mark as taken today"}
                    </button>
                  </div>

                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => editMedication(item)}
                      aria-label={`Edit ${item.name}`}
                      title="Edit medication"
                    >
                      <Pencil size={17} />
                    </button>

                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => deleteMedication(item.id)}
                      aria-label={`Delete ${item.name}`}
                      title="Delete medication"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <ClipboardList size={32} />

            <h2>
              {medications.length === 0
                ? "No medications added yet"
                : "No matching medications"}
            </h2>

            <p>
              {medications.length === 0
                ? "Add a medication above to organize its details."
                : "Try changing your search or filter."}
            </p>

            {medications.length > 0 && (
              <button
                className="text-action"
                onClick={() => {
                  setSearch("");
                  setFilter("All");
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>

      <p className="disclaimer">
        This is an organizational tracker, not a prescription,
        dosage-verification, or reminder service. Marking an entry
        records your own daily status; it does not verify that a dose
        was taken. Follow your healthcare professional's instructions.
        Entries are stored locally in this browser.
      </p>
    </div>
  );
}

export default MedicationTracker;
