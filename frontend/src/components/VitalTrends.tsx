
import { useMemo, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  FileText,
  Info,
  RefreshCw,
  TrendingUp,
  Minus,
} from "lucide-react";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type ReportHistoryItem = {
  id: number;
  filename: string;
  file_hash: string | null;
  question: string;
  answer: string | null;
  source_pages: number[];
  sources: {
    page_number: number;
    text: string;
    similarity_score?: number;
  }[];
  created_at: string;
};

type Measurement = {
  reportId: number;
  reportName: string;
  date: string;
  dateLabel: string;
  name: string;
  value: number;
  unit: string;
  pageNumber: number | null;
};

type Props = {
  reports: ReportHistoryItem[];
  loading: boolean;
  error: string;
  onRefresh: () => void;
};

const metricDefinitions = [
  {
    name: "Haemoglobin",
    unit: "g/dL",
    color: "#3978d5",
    pattern: /(?:haemoglobin|hemoglobin)\s*[:\-]?\s*(\d+(?:\.\d+)?)/gi,
  },
  {
    name: "Blood Glucose",
    unit: "mg/dL",
    color: "#17a589",
    pattern: /(?:blood\s+)?glucose\s*[:\-]?\s*(\d+(?:\.\d+)?)/gi,
  },
  {
    name: "Total Cholesterol",
    unit: "mg/dL",
    color: "#9874dc",
    pattern: /(?:total\s+)?cholesterol\s*[:\-]?\s*(\d+(?:\.\d+)?)/gi,
  },
];

// Group multiple analyses of the same PDF into one report.
//
// New records use their SHA-256 fingerprint.
// Older records without a fingerprint use their filename
// as a best-effort fallback.
function getUniqueReports(
  reports: ReportHistoryItem[]
): ReportHistoryItem[] {
  const groupedReports = new Map<string, ReportHistoryItem>();

  const sortedReports = [...reports].sort(
    (a, b) =>
      new Date(b.created_at).getTime() -
      new Date(a.created_at).getTime()
  );

  for (const report of sortedReports) {
    const fingerprint = report.file_hash?.trim();

    const key = fingerprint
      ? `hash:${fingerprint}`
      : `legacy:${report.filename.trim().toLowerCase()}`;

    // Because reports are sorted newest first,
    // the first record is the latest analysis of that PDF.
    if (!groupedReports.has(key)) {
      groupedReports.set(key, report);
    }
  }

  return [...groupedReports.values()];
}

function extractMeasurements(
  reports: ReportHistoryItem[]
): Measurement[] {
  const result: Measurement[] = [];

  for (const report of reports) {
    const date = new Date(report.created_at);

    const dateLabel = Number.isNaN(date.getTime())
      ? "Date unavailable"
      : date.toLocaleDateString([], {
          day: "numeric",
          month: "short",
          year: "numeric",
        });

    // Avoid counting the same extracted value multiple times
    // when overlapping source passages contain identical text.
    const seenMeasurements = new Set<string>();

    for (const source of report.sources || []) {
      const sourceText = source.text || "";

      if (!sourceText.trim()) continue;

      for (const definition of metricDefinitions) {
        const matches = [
          ...sourceText.matchAll(definition.pattern),
        ];

        for (const match of matches) {
          const value = Number(match[1]);

          if (!Number.isFinite(value)) continue;

          const pageNumber = source.page_number ?? null;

          const duplicateKey = [
            definition.name,
            pageNumber ?? "unknown",
            value,
          ].join("-");

          if (seenMeasurements.has(duplicateKey)) {
            continue;
          }

          seenMeasurements.add(duplicateKey);

          result.push({
            reportId: report.id,
            reportName: report.filename,
            date: report.created_at,
            dateLabel,
            name: definition.name,
            value,
            unit: definition.unit,
            pageNumber,
          });
        }
      }
    }
  }

  return result.sort(
    (a, b) =>
      new Date(a.date).getTime() -
      new Date(b.date).getTime()
  );
}

function VitalTrends({
  reports,
  loading,
  error,
  onRefresh,
}: Props) {
  // First identify distinct PDF files.
  const uniqueReports = useMemo(
    () => getUniqueReports(reports),
    [reports]
  );

  // Extract measurements only from the latest analysis
  // associated with each distinct PDF.
  const measurements = useMemo(
    () => extractMeasurements(uniqueReports),
    [uniqueReports]
  );

  const reportOptions = useMemo(() => {
    return uniqueReports
      .filter((report) =>
        measurements.some(
          (measurement) => measurement.reportId === report.id
        )
      )
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() -
          new Date(b.created_at).getTime()
      );
  }, [uniqueReports, measurements]);

  const [firstReportId, setFirstReportId] = useState("");
  const [secondReportId, setSecondReportId] = useState("");

  const effectiveFirstId =
    firstReportId &&
    reportOptions.some(
      (report) => String(report.id) === firstReportId
    )
      ? firstReportId
      : reportOptions.length > 0
        ? String(reportOptions[0].id)
        : "";

  const effectiveSecondId =
    secondReportId &&
    reportOptions.some(
      (report) => String(report.id) === secondReportId
    )
      ? secondReportId
      : reportOptions.length > 1
        ? String(reportOptions[reportOptions.length - 1].id)
        : "";

  const firstReport = reportOptions.find(
    (report) => String(report.id) === effectiveFirstId
  );

  const secondReport = reportOptions.find(
    (report) => String(report.id) === effectiveSecondId
  );

  const getReportMeasurement = (
    reportId: number,
    metricName: string
  ) => {
    const matching = measurements.filter(
      (measurement) =>
        measurement.reportId === reportId &&
        measurement.name === metricName
    );

    return matching.length
      ? matching[matching.length - 1]
      : null;
  };

  const comparisonRows = metricDefinitions.map((metric) => {
    const first = firstReport
      ? getReportMeasurement(firstReport.id, metric.name)
      : null;

    const second = secondReport
      ? getReportMeasurement(secondReport.id, metric.name)
      : null;

    const difference =
      first && second ? second.value - first.value : null;

    const percentage =
      difference !== null && first && first.value !== 0
        ? (difference / Math.abs(first.value)) * 100
        : null;

    return {
      ...metric,
      first,
      second,
      difference,
      percentage,
    };
  });

  const getMetricRecords = (metricName: string) =>
    measurements.filter(
      (measurement) => measurement.name === metricName
    );

  const uniqueReportCount = reportOptions.length;
  const totalMeasurements = measurements.length;

  const metricsWithHistory = metricDefinitions.filter(
    (metric) =>
      getMetricRecords(metric.name).length >= 2
  ).length;

  return (
    <div className="secondary-page vital-trends-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <TrendingUp size={14} />
            LONGITUDINAL HEALTH TRACKING
          </div>

          <h1>Vital trends.</h1>

          <p>
            Follow how extracted health measurements change
            across your saved medical reports.
          </p>
        </div>

        <div className="heading-icon">
          <TrendingUp size={27} />
        </div>
      </div>

      <div className="analytics-notice">
        <Info size={21} />

        <div>
          <strong>Understand changes across reports.</strong>

          <p>
            This page compares extracted values from different
            medical reports. Changes are descriptive only.
            An increase or decrease does not automatically
            indicate improvement or deterioration in health.
          </p>
        </div>
      </div>

      {error && <p className="auth-error">{error}</p>}

      <div className="overview-stats vital-trends-summary">
        <div className="overview-card">
          <div className="stat-icon purple">
            <FileText size={21} />
          </div>

          <span>Reports with measurements</span>
          <strong>{uniqueReportCount}</strong>
          <small>Distinct PDFs containing recognized values</small>
        </div>

        <div className="overview-card">
          <div className="stat-icon blue">
            <Activity size={21} />
          </div>

          <span>Recorded measurements</span>
          <strong>{totalMeasurements}</strong>
          <small>Extracted measurement entries</small>
        </div>

        <div className="overview-card">
          <div className="stat-icon green">
            <TrendingUp size={21} />
          </div>

          <span>Metrics with trend history</span>
          <strong>{metricsWithHistory} / 3</strong>
          <small>At least two recorded values</small>
        </div>
      </div>

      <div className="dashboard-card vital-comparison-card">
        <div className="section-heading">
          <div>
            <h2>Compare two reports</h2>
            <p>
              Select different PDFs to compare their extracted measurements.
            </p>
          </div>

          <FileText size={21} />
        </div>

        {reportOptions.length < 2 ? (
          <div className="vital-empty-message">
            <CalendarDays size={25} />

            <div>
              <strong>More reports are needed</strong>
              <p>
                Upload and analyze another distinct medical PDF
                to compare measurements across reports.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="vital-report-selectors">
              <label>
                <span>First report</span>
                <select
                  value={effectiveFirstId}
                  onChange={(event) =>
                    setFirstReportId(event.target.value)
                  }
                >
                  {reportOptions.map((report) => (
                    <option
                      key={report.id}
                      value={String(report.id)}
                    >
                      {report.filename} ·{" "}
                      {new Date(report.created_at).toLocaleDateString()}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Second report</span>
                <select
                  value={effectiveSecondId}
                  onChange={(event) =>
                    setSecondReportId(event.target.value)
                  }
                >
                  {reportOptions.map((report) => (
                    <option
                      key={report.id}
                      value={String(report.id)}
                    >
                      {report.filename} ·{" "}
                      {new Date(report.created_at).toLocaleDateString()}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {effectiveFirstId === effectiveSecondId ? (
              <div className="vital-empty-message">
                <Info size={19} />
                <p>
                  Select two different reports to compare their values.
                </p>
              </div>
            ) : (
              <div className="vital-comparison-table">
                <div className="vital-comparison-header">
                  <span>Measurement</span>
                  <span>First report</span>
                  <span>Second report</span>
                  <span>Difference</span>
                </div>

                {comparisonRows.map((row) => (
                  <div
                    className="vital-comparison-row"
                    key={row.name}
                  >
                    <strong>{row.name}</strong>

                    <span>
                      {row.first
                        ? `${row.first.value} ${row.unit}`
                        : "Not found"}
                    </span>

                    <span>
                      {row.second
                        ? `${row.second.value} ${row.unit}`
                        : "Not found"}
                    </span>

                    <span className="vital-difference">
                      {row.difference === null ? (
                        "Unavailable"
                      ) : (
                        <>
                          {row.difference > 0 ? (
                            <ArrowUpRight size={15} />
                          ) : row.difference < 0 ? (
                            <ArrowDownRight size={15} />
                          ) : (
                            <Minus size={15} />
                          )}

                          {row.difference > 0 ? "+" : ""}
                          {row.difference.toFixed(2)} {row.unit}

                          {row.percentage !== null && (
                            <small>
                              ({row.percentage > 0 ? "+" : ""}
                              {row.percentage.toFixed(1)}%)
                            </small>
                          )}
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        <p className="vital-footnote">
          Differences are calculated from extracted numbers.
          Missing measurements are not treated as zero.
        </p>
      </div>

      <div className="section-heading vital-section-heading">
        <div>
          <h2>Measurement timelines</h2>
          <p>
            Each chart shows actual recorded values from distinct PDFs.
          </p>
        </div>

        <button
          type="button"
          className="text-action"
          onClick={onRefresh}
          disabled={loading}
        >
          <RefreshCw size={15} />
          {loading ? "Refreshing..." : "Refresh data"}
        </button>
      </div>

      {loading && reports.length === 0 ? (
        <div className="empty-state">
          <Activity size={30} />
          <h2>Loading your measurements...</h2>
          <p>Retrieving saved report information.</p>
        </div>
      ) : measurements.length === 0 ? (
        <div className="dashboard-card">
          <div className="empty-state">
            <FileText size={32} />
            <h2>No measurement history yet</h2>
            <p>
              Analyze a medical report to start building your
              measurement timelines.
            </p>
          </div>
        </div>
      ) : (
        <div className="vital-timeline-grid">
          {metricDefinitions.map((metric) => {
            const records = getMetricRecords(metric.name);

            return (
              <div
                className="dashboard-card vital-timeline-card"
                key={metric.name}
              >
                <div className="vital-timeline-heading">
                  <div>
                    <h2>{metric.name}</h2>
                    <p>
                      {records.length} recorded value(s) · {metric.unit}
                    </p>
                  </div>

                  <span
                    className="vital-metric-dot"
                    style={{ background: metric.color }}
                  />
                </div>

                {records.length < 2 ? (
                  <div className="vital-empty-message">
                    <Info size={19} />
                    <p>
                      One recorded value is available. More distinct
                      reports are needed to show a meaningful timeline.
                    </p>
                  </div>
                ) : (
                  <div className="vital-chart-container">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={records.map((record) => ({
                          date: record.dateLabel,
                          value: record.value,
                          report: record.reportName,
                        }))}
                        margin={{
                          top: 12,
                          right: 18,
                          left: 4,
                          bottom: 5,
                        }}
                      >
                        <CartesianGrid
                          stroke="#edf1f7"
                          strokeDasharray="4 4"
                          vertical={false}
                        />

                        <XAxis
                          dataKey="date"
                          tick={{ fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                        />

                        <YAxis
                          domain={["auto", "auto"]}
                          tick={{ fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                          width={45}
                        />

                        <Tooltip
                          formatter={(value) => [
                            `${value} ${metric.unit}`,
                            metric.name,
                          ]}
                          labelFormatter={(label) =>
                            `Report date: ${label}`
                          }
                        />

                        <Line
                          type="monotone"
                          dataKey="value"
                          stroke={metric.color}
                          strokeWidth={3}
                          dot={{
                            r: 6,
                            fill: metric.color,
                            stroke: "#ffffff",
                            strokeWidth: 2,
                          }}
                          activeDot={{ r: 8 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="vital-record-summary">
                  <div>
                    <span>First recorded</span>
                    <strong>
                      {records.length
                        ? `${records[0].value} ${metric.unit}`
                        : "—"}
                    </strong>
                  </div>

                  <div>
                    <span>Latest recorded</span>
                    <strong>
                      {records.length
                        ? `${records[records.length - 1].value} ${metric.unit}`
                        : "—"}
                    </strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="dashboard-card vital-report-history">
        <div className="section-heading">
          <div>
            <h2>Measurement history</h2>
            <p>
              Chronological record of values extracted from distinct PDFs.
            </p>
          </div>

          <CalendarDays size={21} />
        </div>

        {measurements.length === 0 ? (
          <p className="vital-footnote">
            No measurement records are available yet.
          </p>
        ) : (
          <div className="vital-history-list">
            {[...measurements].reverse().map((measurement, index) => (
              <div
                className="vital-history-item"
                key={`${measurement.reportId}-${measurement.name}-${index}`}
              >
                <div className="activity-icon">
                  <FileText size={17} />
                </div>

                <div>
                  <strong>
                    {measurement.name}: {measurement.value}{" "}
                    {measurement.unit}
                  </strong>

                  <p>
                    {measurement.dateLabel} · {measurement.reportName}
                  </p>

                  <small>
                    {measurement.pageNumber
                      ? `Source page ${measurement.pageNumber}`
                      : "Source page unavailable"}
                  </small>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="disclaimer analytics-disclaimer">
        <Info size={17} />
        <p>
          Values are extracted from available PDF source text and
          may be incomplete or inaccurate. Comparisons describe
          numerical differences only; they do not determine whether
          a change is medically significant. Consult a qualified
          healthcare professional for interpretation.
        </p>
      </div>
    </div>
  );
}

export default VitalTrends;
