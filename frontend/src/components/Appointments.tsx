import { useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import {
  CalendarDays,
  Clock,
  Plus,
  Trash2,
  MapPin,
  User,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Bell,
  BellRing,
  BellOff,
} from "lucide-react";
import { appointmentApi, notificationApi } from "../services/api";
import DoctorMap from "./DoctorMap";

type AppointmentItem = {
  id: number;
  user_id: number;
  doctor_name: string | null;
  hospital_name: string;
  speciality: string | null;
  appointment_date: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
  booking_type: "manual" | "demo" | "external";
  status: "booked" | "cancelled" | "completed";
  reminder_minutes: number;
  created_at: string;
};

const REMINDER_OPTIONS = [
  { value: 10, label: "10 minutes before" },
  { value: 30, label: "30 minutes before" },
  { value: 60, label: "1 hour before" },
  { value: 1440, label: "1 day before" },
];

const REMINDER_STORAGE_KEY = "mediassist_sent_reminders";

function getErrorMessage(error: unknown): string {
  if (
    axios.isAxiosError(error) &&
    typeof error.response?.data?.detail === "string"
  ) {
    return error.response.data.detail;
  }

  return "Something went wrong. Please try again.";
}

function formatAppointmentDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getReminderLabel(minutes: number): string {
  return (
    REMINDER_OPTIONS.find((option) => option.value === minutes)?.label ??
    `${minutes} minutes before`
  );
}

function getSentReminders(): number[] {
  try {
    const saved = localStorage.getItem(REMINDER_STORAGE_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (value): value is number =>
        typeof value === "number" && Number.isFinite(value)
    );
  } catch {
    return [];
  }
}

function Appointments() {
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const [hospitalName, setHospitalName] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [speciality, setSpeciality] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [reminderMinutes, setReminderMinutes] = useState(30);

  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermission | "unsupported">(
      typeof window !== "undefined" && "Notification" in window
        ? Notification.permission
        : "unsupported"
    );

  const [reminderMessage, setReminderMessage] = useState("");

  const loadAppointments = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await appointmentApi.getAll();

      setAppointments(
        Array.isArray(response.data) ? response.data : []
      );
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAppointments();
  }, []);

  // Request notification permission through a user action.
  const enableNotifications = async () => {
    if (!("Notification" in window)) {
      setNotificationPermission("unsupported");
      setReminderMessage(
        "Your browser does not support desktop notifications."
      );
      return;
    }

    try {
      const permission = await Notification.requestPermission();

      setNotificationPermission(permission);

      if (permission === "granted") {
        setReminderMessage(
          "Browser notifications enabled successfully!"
        );
      } else if (permission === "denied") {
        setReminderMessage(
          "Notifications are blocked. Allow them in your browser site settings."
        );
      } else {
        setReminderMessage(
          "Notification permission was not granted."
        );
      }
    } catch {
      setReminderMessage(
        "Unable to request notification permission."
      );
    }
  };

  // Check upcoming appointments and trigger reminders.
  useEffect(() => {
    if (notificationPermission !== "granted") {
      return;
    }

    const checkReminders = () => {
      const now = Date.now();
      const sentReminders = getSentReminders();

      appointments.forEach((appointment) => {
        if (appointment.status !== "booked") {
          return;
        }

        const appointmentTime = new Date(
          appointment.appointment_date
        ).getTime();

        if (!Number.isFinite(appointmentTime)) {
          return;
        }

        const reminderTime =
          appointmentTime - appointment.reminder_minutes * 60 * 1000;

        const alreadySent = sentReminders.includes(appointment.id);

        if (
          !alreadySent &&
          now >= reminderTime &&
          now < appointmentTime
        ) {
          try {
            const notification = new Notification(
              "MediAssist AI - Appointment Reminder",
              {
                body:
                  `${appointment.hospital_name} is scheduled for ` +
                  `${formatAppointmentDate(appointment.appointment_date)}.`,
                icon: "/favicon.ico",
                tag: `mediassist-appointment-${appointment.id}`,
              }
            );

            notification.onclick = () => {
              window.focus();
              notification.close();
            };

            sentReminders.push(appointment.id);

            try {
              localStorage.setItem(
                REMINDER_STORAGE_KEY,
                JSON.stringify(sentReminders)
              );
            } catch {
              // The notification was still sent if storage is unavailable.
            }

            // Save the appointment reminder in the Notifications Centre.
            void notificationApi
              .create({
                title: "Appointment reminder",
                message:
                  `${appointment.hospital_name} is scheduled for ` +
                  `${formatAppointmentDate(appointment.appointment_date)}.` +
                  (appointment.doctor_name
                    ? ` Doctor: ${appointment.doctor_name}.`
                    : ""),
                notification_type: "appointment",
              })
              .catch((error) => {
                console.error(
                  "Unable to save appointment reminder:",
                  error
                );
              });

            setReminderMessage(
              `Reminder sent for ${appointment.hospital_name}.`
            );
          } catch {
            setReminderMessage(
              "A reminder could not be displayed by your browser."
            );
          }
        }
      });
    };

    checkReminders();

    const intervalId = window.setInterval(
      checkReminders,
      15000
    );

    return () => {
      window.clearInterval(intervalId);
    };
  }, [appointments, notificationPermission]);

  const handleAddAppointment = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!hospitalName.trim() || !appointmentDate || !appointmentTime) {
      setError("Please enter the hospital, date, and time.");
      return;
    }

    const selectedDate = new Date(
      `${appointmentDate}T${appointmentTime}`
    );

    if (Number.isNaN(selectedDate.getTime())) {
      setError("Please enter a valid appointment date and time.");
      return;
    }

    if (selectedDate.getTime() <= Date.now()) {
      setError("Please choose a future appointment date and time.");
      return;
    }

    setSaving(true);

    try {
      const response = await appointmentApi.create({
        hospital_name: hospitalName.trim(),
        doctor_name: doctorName.trim() || null,
        speciality: speciality.trim() || null,
        appointment_date: selectedDate.toISOString(),
        address: address.trim() || null,
        notes: notes.trim() || null,
        booking_type: "manual",
        reminder_minutes: reminderMinutes,
      });

      setAppointments((previous) =>
        [...previous, response.data].sort(
          (a, b) =>
            new Date(a.appointment_date).getTime() -
            new Date(b.appointment_date).getTime()
        )
      );

      setHospitalName("");
      setDoctorName("");
      setSpeciality("");
      setAppointmentDate("");
      setAppointmentTime("");
      setAddress("");
      setNotes("");
      setReminderMinutes(30);

      setSuccess(
        "Appointment saved successfully with your reminder preference."
      );
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCancelAppointment = async (appointmentId: number) => {
    setError("");
    setSuccess("");
    setUpdatingId(appointmentId);

    try {
      const response = await appointmentApi.update(appointmentId, {
        status: "cancelled",
      });

      setAppointments((previous) =>
        previous.map((item) =>
          item.id === appointmentId ? response.data : item
        )
      );

      setSuccess("Appointment cancelled successfully.");
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteAppointment = async (appointmentId: number) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this appointment?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setDeletingId(appointmentId);

    try {
      await appointmentApi.delete(appointmentId);

      setAppointments((previous) =>
        previous.filter((item) => item.id !== appointmentId)
      );

      setSuccess("Appointment deleted successfully.");
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="secondary-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">CARE PLANNING</span>
          <h1>Appointments.</h1>
          <p>
            Discover nearby healthcare facilities and organize your
            appointments in one place.
          </p>
        </div>
      </div>

      {/* HEALTHCARE FACILITY DISCOVERY */}

      <DoctorMap />

      {/* NOTIFICATION SETTINGS */}

      <div className="dashboard-card" style={{ marginTop: "24px" }}>
        <div className="section-heading">
          <div>
            <h2>
              <Bell size={19} /> Appointment reminders
            </h2>
            <p>
              Receive browser notifications before your appointments.
            </p>
          </div>

          {notificationPermission === "granted" ? (
            <CheckCircle2 size={22} color="#16a34a" />
          ) : notificationPermission === "denied" ? (
            <BellOff size={22} color="#dc2626" />
          ) : (
            <BellRing size={22} />
          )}
        </div>

        <div className="appointment-reminder-settings">
          {notificationPermission === "granted" ? (
            <p className="form-success">
              <CheckCircle2 size={16} />
              Browser notifications are enabled.
            </p>
          ) : notificationPermission === "denied" ? (
            <p className="form-error">
              Notifications are blocked. Change the permission in your
              browser site settings to enable reminders.
            </p>
          ) : notificationPermission === "unsupported" ? (
            <p className="form-error">
              This browser does not support desktop notifications.
            </p>
          ) : (
            <>
              <p>
                Enable notifications to receive reminders while
                MediAssist AI is open.
              </p>

              <button
                type="button"
                className="primary-button"
                onClick={() => void enableNotifications()}
              >
                <BellRing size={17} />
                Enable notifications
              </button>
            </>
          )}

          {reminderMessage && (
            <p role="status">{reminderMessage}</p>
          )}
        </div>
      </div>

      {/* ADD APPOINTMENT */}

      <div className="dashboard-card" style={{ marginTop: "24px" }}>
        <div className="section-heading">
          <div>
            <h2>Add an appointment</h2>
            <p>
              Save your hospital, doctor, and appointment details.
            </p>
          </div>
        </div>

        <form className="auth-form" onSubmit={handleAddAppointment}>
          <label>
            Hospital / clinic name
            <input
              type="text"
              value={hospitalName}
              onChange={(event) => setHospitalName(event.target.value)}
              placeholder="Example: City Care Hospital"
              maxLength={200}
              required
            />
          </label>

          <label>
            Doctor name (optional)
            <input
              type="text"
              value={doctorName}
              onChange={(event) => setDoctorName(event.target.value)}
              placeholder="Enter doctor's name"
              maxLength={150}
            />
          </label>

          <label>
            Speciality (optional)
            <input
              type="text"
              value={speciality}
              onChange={(event) => setSpeciality(event.target.value)}
              placeholder="Example: General Medicine"
              maxLength={100}
            />
          </label>

          <label>
            Date
            <input
              type="date"
              value={appointmentDate}
              onChange={(event) => setAppointmentDate(event.target.value)}
              min={new Date().toLocaleDateString("en-CA")}
              required
            />
          </label>

          <label>
            Time
            <input
              type="time"
              value={appointmentTime}
              onChange={(event) => setAppointmentTime(event.target.value)}
              required
            />
          </label>

          <label>
            Reminder
            <select
              value={reminderMinutes}
              onChange={(event) =>
                setReminderMinutes(Number(event.target.value))
              }
            >
              {REMINDER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            Hospital address (optional)
            <input
              type="text"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="Enter hospital address"
            />
          </label>

          <label>
            Notes (optional)
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Additional appointment details"
              rows={3}
              maxLength={1000}
            />
          </label>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          {success && (
            <p className="form-success" role="status">
              {success}
            </p>
          )}

          <button
            type="submit"
            className="primary-button"
            disabled={saving}
          >
            <Plus size={17} />
            {saving ? "Saving..." : "Add appointment"}
          </button>
        </form>
      </div>

      {/* SAVED APPOINTMENTS */}

      <div className="dashboard-card" style={{ marginTop: "24px" }}>
        <div className="section-heading">
          <div>
            <h2>Your appointments</h2>
            <p>
              {appointments.length} appointment(s) saved to your account.
            </p>
          </div>

          <button
            type="button"
            className="secondary-button"
            onClick={() => void loadAppointments()}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="empty-state">
            <RefreshCw size={28} />
            <p>Loading your appointments...</p>
          </div>
        ) : appointments.length > 0 ? (
          <div className="history-list">
            {appointments.map((item) => (
              <div className="activity-row" key={item.id}>
                <div className="activity-icon">
                  <CalendarDays size={18} />
                </div>

                <div className="history-conversation-info">
                  <strong>{item.hospital_name}</strong>

                  <p>
                    <Clock size={14} />{" "}
                    {formatAppointmentDate(item.appointment_date)}
                  </p>

                  {item.doctor_name && (
                    <p>
                      <User size={14} /> {item.doctor_name}
                    </p>
                  )}

                  {item.speciality && (
                    <p>
                      <strong>Speciality:</strong> {item.speciality}
                    </p>
                  )}

                  {item.address && (
                    <p>
                      <MapPin size={14} /> {item.address}
                    </p>
                  )}

                  {item.notes && <p>{item.notes}</p>}

                  <p>
                    <strong>Status:</strong>{" "}
                    {item.status === "booked"
                      ? "Booked / saved"
                      : item.status === "cancelled"
                        ? "Cancelled"
                        : "Completed"}
                  </p>

                  {item.status === "booked" && (
                    <p>
                      <Bell size={14} />{" "}
                      Reminder: {getReminderLabel(item.reminder_minutes)}
                    </p>
                  )}

                  {item.booking_type === "manual" && (
                    <p>
                      <small>
                        Personal appointment record — not an external
                        hospital booking confirmation.
                      </small>
                    </p>
                  )}
                </div>

                <div className="appointment-actions">
                  {item.status === "booked" && (
                    <button
                      type="button"
                      className="secondary-button"
                      title="Cancel appointment"
                      disabled={updatingId === item.id}
                      onClick={() =>
                        void handleCancelAppointment(item.id)
                      }
                    >
                      <XCircle size={16} />
                      {updatingId === item.id ? "Updating..." : "Cancel"}
                    </button>
                  )}

                  <button
                    type="button"
                    className="secondary-button"
                    title="Delete appointment"
                    disabled={deletingId === item.id}
                    onClick={() =>
                      void handleDeleteAppointment(item.id)
                    }
                  >
                    <Trash2 size={16} />
                    {deletingId === item.id ? "Deleting..." : "Delete"}
                  </button>

                  {item.status === "completed" && (
                    <CheckCircle2 size={18} />
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <CalendarDays size={32} />
            <h2>No appointments added</h2>
            <p>
              Add an appointment above to keep your healthcare schedule
              organized.
            </p>
          </div>
        )}
      </div>

      <p className="disclaimer">
        Appointment records are stored in your MediAssist AI account.
        Browser reminders work while the application is open and
        notifications are permitted. They are not guaranteed after
        closing the browser. This feature does not directly book
        appointments with hospitals or connect to external calendars.
        Healthcare facility listings are sourced from OpenStreetMap
        and may be incomplete or outdated. Always verify details
        directly with the facility.
      </p>
    </div>
  );
}

export default Appointments;