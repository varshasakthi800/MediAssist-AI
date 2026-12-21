
import { useMemo, useState } from "react";
import {
  Activity,
  FileText,
  HeartPulse,
  RefreshCw,
  TrendingUp,
  Droplet,
  ShieldCheck,
  Info,
  X,
  CalendarDays,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Eye,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type ReportHistoryItem = {
  id: number;
  filename: string;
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
  fasting: boolean;
  sourceText: string;
  pageNumber: number | null;
};

type Props = {
  reports: ReportHistoryItem[];
  loading: boolean;
  error: string;
  onRefresh: () => void;
};

type Comparison = {
  title: string;
  description: string;
  min?: number;
  max: number;
  measured: number;
  unit: string;
  kind: "interval" | "upper-limit";
};

type DateRange = "7" | "30" | "90" | "all";

const definitions = [
  {
    name: "Haemoglobin",
    unit: "g/dL",
    pattern: /(?:haemoglobin|hemoglobin)\s*[:\-]?\s*(\d+(?:\.\d+)?)/gi,
  },
  {
    name: "Blood Glucose",
    unit: "mg/dL",
    pattern: /(?:blood\s+)?glucose\s*[:\-]?\s*(\d+(?:\.\d+)?)/gi,
  },
  {
    name: "Total Cholesterol",
    unit: "mg/dL",
    pattern: /(?:total\s+)?cholesterol\s*[:\-]?\s*(\d+(?:\.\d+)?)/gi,
  },
];

const colors = ["#3978d5", "#17a589", "#9874dc"];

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

    for (const source of report.sources || []) {
      const sourceText = source.text || "";

      if (!sourceText.trim()) continue;

      const lines = sourceText.split(/\r?\n/);

      for (const definition of definitions) {
        const matches = [...sourceText.matchAll(definition.pattern)];

        if (!matches.length) continue;

        const matchingLine =
          lines.find((line) =>
            definition.name === "Haemoglobin"
              ? /haemoglobin|hemoglobin/i.test(line)
              : definition.name === "Blood Glucose"
                ? /glucose/i.test(line)
                : /cholesterol/i.test(line)
          ) || "";

        for (const match of matches) {
          const value = Number(match[1]);

          if (!Number.isFinite(value)) continue;

          result.push({
            reportId: report.id,
            reportName: report.filename,
            date: report.created_at,
            dateLabel,
            name: definition.name,
            value,
            unit: definition.unit,
            fasting:
              definition.name === "Blood Glucose" &&
              /fasting/i.test(matchingLine),
            sourceText,
            pageNumber: source.page_number ?? null,
          });
        }
      }
    }
  }

  return result.sort(
    (a, b) =>
      new Date(a.date).getTime() - new Date(b.date).getTime()
  );
}

function ComparisonChart({
  comparison,
}: {
  comparison: Comparison;
}) {
  const lower = comparison.min ?? 0;
  const upper = comparison.max;

  const domainMax = Math.max(
    upper * 1.2,
    comparison.measured * 1.15,
    1
  );

  const data = [
    {
      name: comparison.title,
      measured: comparison.measured,
    },
  ];

  return (
    <div className="analytics-comparison-item">
      <div className="analytics-range-heading">
        <div>
          <strong>{comparison.title}</strong>
          <p>
            Measured: {comparison.measured} {comparison.unit}
          </p>
        </div>

        <span className="analytics-range-available">
          {comparison.kind === "interval"
            ? `${lower}–${upper} ${comparison.unit}`
            : `Desirable: below ${upper} ${comparison.unit}`}
        </span>
      </div>

      <div className="analytics-range-chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            layout="vertical"
            data={data}
            margin={{ top: 8, right: 20, left: 8, bottom: 8 }}
          >
            <CartesianGrid
              stroke="#edf1f7"
              strokeDasharray="4 4"
              vertical
              horizontal={false}
            />

            <XAxis
              type="number"
              domain={[0, domainMax]}
              tick={{ fontSize: 10 }}
            />

            <YAxis type="category" dataKey="name" hide />

            <Tooltip
              formatter={(value) => [
                `${value} ${comparison.unit}`,
                "Measured value",
              ]}
            />

            {comparison.kind === "interval" ? (
              <>
                <ReferenceArea
                  x1={lower}
                  x2={upper}
                  fill="#17a589"
                  fillOpacity={0.17}
                />
                <ReferenceLine
                  x={lower}
                  stroke="#17a589"
                  strokeDasharray="4 4"
                />
                <ReferenceLine
                  x={upper}
                  stroke="#17a589"
                  strokeDasharray="4 4"
                />
              </>
            ) : (
              <ReferenceLine
                x={upper}
                stroke="#17a589"
                strokeWidth={2}
                strokeDasharray="5 4"
                label={{
                  value: "200",
                  position: "top",
                  fontSize: 10,
                }}
              />
            )}

            <Bar
              dataKey="measured"
              fill="#3978d5"
              barSize={24}
              radius={[5, 5, 5, 5]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="analytics-range-caption">
        {comparison.description}
      </p>
    </div>
  );
}

function GaugeCard({
  title,
  value,
  min,
  max,
  unit,
}: {
  title: string;
  value: number;
  min: number;
  max: number;
  unit: string;
}) {
  const percentage = Math.max(
    0,
    Math.min(100, ((value - min) / (max - min)) * 100)
  );

  return (
    <div className="analytics-gauge-item">
      <div className="analytics-gauge">
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            data={[
              {
                name: title,
                value: percentage,
                fill: "#3978d5",
              },
            ]}
            startAngle={180}
            endAngle={0}
            innerRadius="72%"
            outerRadius="100%"
            barSize={14}
          >
            <PolarAngleAxis
              type="number"
              domain={[0, 100]}
              tick={false}
            />
            <RadialBar
              dataKey="value"
              cornerRadius={8}
              background={{ fill: "#eaf0f8" }}
            />
          </RadialBarChart>
        </ResponsiveContainer>

        <div className="analytics-gauge-value">
          <strong>{value}</strong>
          <span>{unit}</span>
        </div>
      </div>

      <strong>{title}</strong>

      <p>
        Comparison scale: {min}–{max} {unit}
      </p>
    </div>
  );
}

function MeasurementDetails({
  measurement,
  onClose,
}: {
  measurement: Measurement;
  onClose: () => void;
}) {
  return (
    <div
      className="analytics-modal-overlay"
      onClick={onClose}
    >
      <div
        className="analytics-details-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="measurement-details-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="analytics-modal-header">
          <div>
            <span className="eyebrow">
              <FileText size={13} />
              SOURCE REPORT DETAILS
            </span>
            <h2 id="measurement-details-title">
              {measurement.name}
            </h2>
          </div>

          <button
            type="button"
            className="analytics-modal-close"
            onClick={onClose}
            aria-label="Close details"
          >
            <X size={20} />
          </button>
        </div>

        <div className="analytics-detail-value">
          <span>Extracted measurement</span>
          <strong>
            {measurement.value} {measurement.unit}
          </strong>
        </div>

        <div className="analytics-detail-grid">
          <div>
            <span>Report filename</span>
            <strong>{measurement.reportName}</strong>
          </div>

          <div>
            <span>Analysis date</span>
            <strong>{measurement.dateLabel}</strong>
          </div>

          <div>
            <span>Source page</span>
            <strong>
              {measurement.pageNumber
                ? `Page ${measurement.pageNumber}`
                : "Unavailable"}
            </strong>
          </div>

          <div>
            <span>Report ID</span>
            <strong>#{measurement.reportId}</strong>
          </div>
        </div>

        <div className="analytics-source-text">
          <h3>Extracted source text</h3>
          <p>{measurement.sourceText}</p>
        </div>

        <div className="analytics-modal-note">
          <Info size={16} />
          This is extracted text from the saved report analysis.
          It is not a replacement for viewing the original PDF.
        </div>
      </div>
    </div>
  );
}

function HealthAnalytics({
  reports,
  loading,
  error,
  onRefresh,
}: Props) {
  const [dateRange, setDateRange] = useState<DateRange>("all");

  const [selectedMeasurement, setSelectedMeasurement] =
    useState<Measurement | null>(null);

  const measurements = useMemo(
    () => extractMeasurements(reports),
    [reports]
  );

  // Apply the selected date range to the extracted measurements.
  const filteredMeasurements = useMemo(() => {
    if (dateRange === "all") {
      return measurements;
    }

    const today = new Date();
    const cutoffDate = new Date();

    cutoffDate.setDate(
      today.getDate() - Number(dateRange)
    );

    return measurements.filter((measurement) => {
      const measurementDate = new Date(measurement.date);

      return (
        !Number.isNaN(measurementDate.getTime()) &&
        measurementDate >= cutoffDate &&
        measurementDate <= today
      );
    });
  }, [measurements, dateRange]);

  const metricNames = definitions.map((item) => item.name);

  const latestMeasurements = metricNames.map((name) => {
    const matching = filteredMeasurements.filter(
      (measurement) => measurement.name === name
    );

    return matching.length
      ? matching[matching.length - 1]
      : null;
  });

  // Compare the latest and previous values within the selected period.
  const measurementChanges = metricNames.map((name) => {
    const matching = filteredMeasurements.filter(
      (measurement) => measurement.name === name
    );

    if (matching.length < 2) return null;

    const previous = matching[matching.length - 2];
    const latest = matching[matching.length - 1];

    const difference = latest.value - previous.value;

    const percentage =
      previous.value !== 0
        ? (difference / Math.abs(previous.value)) * 100
        : null;

    return {
      name,
      previous,
      latest,
      difference,
      percentage,
    };
  });

  const uniqueReportCount = new Set(
    filteredMeasurements.map((item) => item.reportId)
  ).size;

  const distribution = metricNames
    .map((name, index) => ({
      name,
      value: filteredMeasurements.filter(
        (item) => item.name === name
      ).length,
      color: colors[index],
    }))
    .filter((item) => item.value > 0);

  const comparisons: Comparison[] = [];

  const haemoglobin = latestMeasurements[0];

  if (haemoglobin) {
    comparisons.push({
      title: "Haemoglobin – adult female reference",
      description:
        "General adult female reference interval: 12–15 g/dL. Individual and laboratory ranges may differ.",
      min: 12,
      max: 15,
      measured: haemoglobin.value,
      unit: "g/dL",
      kind: "interval",
    });

    comparisons.push({
      title: "Haemoglobin – adult male reference",
      description:
        "General adult male reference interval: 14–17 g/dL. Individual and laboratory ranges may differ.",
      min: 14,
      max: 17,
      measured: haemoglobin.value,
      unit: "g/dL",
      kind: "interval",
    });
  }

  const glucose = latestMeasurements[1];

  if (glucose?.fasting) {
    comparisons.push({
      title: "Fasting blood glucose",
      description:
        "General adult fasting comparison interval: 70–99 mg/dL. This is not applicable to a non-fasting measurement.",
      min: 70,
      max: 99,
      measured: glucose.value,
      unit: "mg/dL",
      kind: "interval",
    });
  }

  const cholesterol = latestMeasurements[2];

  if (cholesterol) {
    comparisons.push({
      title: "Total cholesterol",
      description:
        "General adult desirable level: below 200 mg/dL. This is a target threshold, not a two-sided reference interval.",
      max: 200,
      measured: cholesterol.value,
      unit: "mg/dL",
      kind: "upper-limit",
    });
  }

  const gauges = comparisons.filter(
    (item) => item.kind === "interval"
  );

  const periodLabel = {
    "7": "Last 7 days",
    "30": "Last 30 days",
    "90": "Last 3 months",
    all: "All time",
  }[dateRange];

  return (
    <div className="secondary-page health-analytics-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <Activity size={14} />
            HEALTH INTELLIGENCE
          </div>

          <h1>Health analytics.</h1>

          <p>
            Visual insights and measurement history from your saved
            medical report analyses.
          </p>
        </div>

        <div className="heading-icon">
          <Activity size={27} />
        </div>
      </div>

      <div className="analytics-notice">
        <ShieldCheck size={21} />

        <div>
          <strong>Your reports. Your health insights.</strong>

          <p>
            Measured values come from your saved PDF source text.
            General adult reference guidance is shown separately
            from laboratory-specific reference intervals.
            These comparisons are informational, not diagnostic.
          </p>
        </div>
      </div>

      <div className="analytics-filter-card">
        <div className="analytics-filter-heading">
          <div className="analytics-filter-icon">
            <CalendarDays size={20} />
          </div>

          <div>
            <strong>Filter by date</strong>
            <p>Choose the period for your health insights.</p>
          </div>
        </div>

        <div className="analytics-date-options">
          {(
            [
              ["7", "7 days"],
              ["30", "30 days"],
              ["90", "3 months"],
              ["all", "All time"],
            ] as const
          ).map(([value, label]) => (
            <button
              type="button"
              key={value}
              className={`analytics-date-button ${
                dateRange === value ? "active" : ""
              }`}
              onClick={() => setDateRange(value)}
              aria-pressed={dateRange === value}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="analytics-filter-result">
          Showing {filteredMeasurements.length} measurement(s) ·{" "}
          {periodLabel}
        </div>
      </div>

      <div className="section-heading analytics-section-heading">
        <div>
          <h2>Health overview</h2>
          <p>Your latest extracted measurements.</p>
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

      {error && <p className="auth-error">{error}</p>}

      {loading && reports.length === 0 ? (
        <div className="empty-state">
          <Activity size={30} />
          <h2>Loading your health data...</h2>
          <p>Retrieving your saved report information.</p>
        </div>
      ) : (
        <>
          <div className="overview-stats analytics-metric-cards">
            {latestMeasurements.map((measurement, index) => {
              const Icon = [
                HeartPulse,
                Droplet,
                TrendingUp,
              ][index];

              return (
                <div
                  className="overview-card analytics-metric-card"
                  key={metricNames[index]}
                >
                  <div className="analytics-card-top">
                    <div
                      className={`stat-icon ${
                        index === 1
                          ? "green"
                          : index === 2
                            ? "purple"
                            : "blue"
                      }`}
                    >
                      <Icon size={21} />
                    </div>

                    <span className="analytics-card-label">
                      {metricNames[index]}
                    </span>
                  </div>

                  <strong className="analytics-big-value">
                    {measurement
                      ? `${measurement.value} ${measurement.unit}`
                      : "—"}
                  </strong>

                  <small>
                    {measurement
                      ? `Report date: ${measurement.dateLabel}`
                      : "No value in selected period"}
                  </small>
                </div>
              );
            })}
          </div>

          <div className="overview-stats analytics-summary-cards">
            <div className="overview-card">
              <div className="stat-icon purple">
                <FileText size={21} />
              </div>

              <span>Reports with measurements</span>
              <strong>{uniqueReportCount}</strong>
              <small>Saved reports in selected period</small>
            </div>

            <div className="overview-card">
              <div className="stat-icon green">
                <Activity size={21} />
              </div>

              <span>Measurements extracted</span>
              <strong>{filteredMeasurements.length}</strong>
              <small>Recognized measurement records</small>
            </div>

            <div className="overview-card">
              <div className="stat-icon blue">
                <ShieldCheck size={21} />
              </div>

              <span>Available comparisons</span>
              <strong>{comparisons.length}</strong>
              <small>General guidance comparisons</small>
            </div>
          </div>

          {/* Measurement changes */}
          <div className="dashboard-card analytics-change-card">
            <div className="section-heading">
              <div>
                <h2>Measurement changes</h2>
                <p>
                  Latest measurement compared with the previous
                  recorded value in {periodLabel.toLowerCase()}.
                </p>
              </div>

              <TrendingUp size={21} />
            </div>

            <div className="analytics-change-grid">
              {measurementChanges.map((change, index) => (
                <div
                  className="analytics-change-item"
                  key={metricNames[index]}
                >
                  <span className="analytics-change-name">
                    {metricNames[index]}
                  </span>

                  {change ? (
                    <>
                      <div className="analytics-change-values">
                        <div>
                          <span>Previous</span>
                          <strong>
                            {change.previous.value}{" "}
                            {change.previous.unit}
                          </strong>
                        </div>

                        <div>
                          <span>Latest</span>
                          <strong>
                            {change.latest.value}{" "}
                            {change.latest.unit}
                          </strong>
                        </div>
                      </div>

                      <div className="analytics-change-difference">
                        {change.difference > 0 ? (
                          <ArrowUpRight size={17} />
                        ) : change.difference < 0 ? (
                          <ArrowDownRight size={17} />
                        ) : (
                          <Minus size={17} />
                        )}

                        <strong>
                          {change.difference > 0 ? "+" : ""}
                          {change.difference.toFixed(2)}{" "}
                          {change.latest.unit}
                        </strong>

                        {change.percentage !== null && (
                          <span>
                            (
                            {change.percentage > 0 ? "+" : ""}
                            {change.percentage.toFixed(1)}%)
                          </span>
                        )}
                      </div>

                      <small>
                        {change.previous.dateLabel} →{" "}
                        {change.latest.dateLabel}
                      </small>
                    </>
                  ) : (
                    <div className="analytics-change-empty">
                      <Info size={17} />
                      <span>
                        Two measurements are needed to calculate
                        a change.
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <p className="analytics-chart-footnote">
              An increase or decrease does not automatically indicate
              improvement or deterioration in health.
            </p>
          </div>

          {filteredMeasurements.length === 0 ? (
            <div className="dashboard-card analytics-empty-card">
              <div className="empty-state">
                <CalendarDays size={32} />

                <h2>No measurements in this period</h2>

                <p>
                  There are no saved measurements for{" "}
                  {periodLabel.toLowerCase()}. Select another
                  date range or upload and analyze a report.
                </p>

                <button
                  type="button"
                  className="text-action"
                  onClick={() => setDateRange("all")}
                >
                  View all available records
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="analytics-dashboard-grid">
                <div className="dashboard-card analytics-wide-card">
                  <div className="section-heading">
                    <div>
                      <h2>Measurement trends</h2>
                      <p>
                        Actual extracted values across report
                        analysis dates.
                      </p>
                    </div>

                    <TrendingUp size={21} />
                  </div>

                  {metricNames.map((name, index) => {
                    const records = filteredMeasurements.filter(
                      (item) => item.name === name
                    );

                    if (!records.length) return null;

                    return (
                      <div
                        className="analytics-chart-section"
                        key={name}
                      >
                        <div className="analytics-chart-title">
                          <div>
                            <h3>{name}</h3>

                            <p>
                              {records.length} recorded value(s) ·{" "}
                              {records[0].unit}
                            </p>
                          </div>
                        </div>

                        <div className="analytics-chart-container">
                          <ResponsiveContainer
                            width="100%"
                            height="100%"
                          >
                            <LineChart
                              data={records.map((record) => ({
                                date: record.dateLabel,
                                value: record.value,
                                report: record.reportName,
                              }))}
                              margin={{
                                top: 12,
                                right: 20,
                                left: 5,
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
                                tick={{ fontSize: 11 }}
                                axisLine={false}
                                tickLine={false}
                              />

                              <YAxis
                                tick={{ fontSize: 11 }}
                                axisLine={false}
                                tickLine={false}
                                width={48}
                                domain={["auto", "auto"]}
                              />

                              <Tooltip
                                formatter={(value) => [
                                  `${value} ${records[0].unit}`,
                                  name,
                                ]}
                                labelFormatter={(label) =>
                                  `Report date: ${label}`
                                }
                              />

                              <Line
                                type="monotone"
                                dataKey="value"
                                stroke={colors[index]}
                                strokeWidth={3}
                                dot={{
                                  r: 7,
                                  fill: colors[index],
                                  stroke: "#ffffff",
                                  strokeWidth: 3,
                                }}
                                activeDot={{ r: 9 }}
                                connectNulls
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="dashboard-card analytics-side-card">
                  <div className="section-heading">
                    <div>
                      <h2>Report composition</h2>
                      <p>Distribution of extracted measurements.</p>
                    </div>
                  </div>

                  <div className="analytics-donut-container">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={distribution}
                          dataKey="value"
                          nameKey="name"
                          innerRadius="62%"
                          outerRadius="88%"
                          paddingAngle={5}
                          stroke="none"
                        >
                          {distribution.map((entry) => (
                            <Cell
                              key={entry.name}
                              fill={entry.color}
                            />
                          ))}
                        </Pie>

                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>

                    <div className="analytics-donut-center">
                      <strong>{filteredMeasurements.length}</strong>
                      <span>Values</span>
                    </div>
                  </div>

                  <div className="analytics-legend">
                    {distribution.map((item) => (
                      <div key={item.name}>
                        <span>
                          <i style={{ background: item.color }} />
                          {item.name}
                        </span>

                        <strong>{item.value}</strong>
                      </div>
                    ))}
                  </div>

                  <p className="analytics-chart-footnote">
                    Counts represent extracted measurements,
                    not medical risk or health status.
                  </p>
                </div>
              </div>

              <div className="dashboard-card analytics-range-card">
                <div className="section-heading">
                  <div>
                    <h2>Reference comparison</h2>

                    <p>
                      General adult guidance compared with
                      your latest measured values.
                    </p>
                  </div>

                  <ShieldCheck size={21} />
                </div>

                <div className="analytics-range-list">
                  {comparisons.map((comparison) => (
                    <ComparisonChart
                      key={comparison.title}
                      comparison={comparison}
                    />
                  ))}

                  {glucose && !glucose.fasting && (
                    <div className="analytics-no-data">
                      <Info size={17} />

                      Glucose: fasting status is not explicitly
                      documented in the extracted report text.
                      The fasting reference interval is therefore
                      not applied.
                    </div>
                  )}
                </div>
              </div>

              <div className="dashboard-card analytics-gauge-card">
                <div className="section-heading">
                  <div>
                    <h2>Reference interval gauges</h2>

                    <p>
                      Visual position within general adult
                      comparison intervals.
                    </p>
                  </div>

                  <Activity size={21} />
                </div>

                {gauges.length === 0 ? (
                  <div className="analytics-no-data">
                    No applicable interval comparisons are available.
                  </div>
                ) : (
                  <div className="analytics-gauge-grid">
                    {gauges.map((item) => (
                      <GaugeCard
                        key={item.title}
                        title={item.title}
                        value={item.measured}
                        min={item.min ?? 0}
                        max={item.max}
                        unit={item.unit}
                      />
                    ))}
                  </div>
                )}

                <p className="analytics-chart-footnote">
                  Gauges show position on a visual scale only.
                  They are not a diagnosis or a clinical risk score.
                </p>
              </div>
            </>
          )}

          {/* Clickable measurement history */}
          <div className="dashboard-card analytics-history-card">
            <div className="section-heading">
              <div>
                <h2>Recent measurement records</h2>
                <p>
                  Select a measurement to inspect its saved
                  source report details.
                </p>
              </div>

              <FileText size={21} />
            </div>

            <div className="analytics-record-list">
              {[...filteredMeasurements]
                .reverse()
                .map((record, index) => (
                  <button
                    type="button"
                    className="analytics-record-button"
                    key={`${record.reportId}-${record.name}-${index}`}
                    onClick={() => setSelectedMeasurement(record)}
                  >
                    <div className="activity-icon">
                      <FileText size={17} />
                    </div>

                    <div className="analytics-record-details">
                      <strong>
                        {record.name}: {record.value} {record.unit}
                      </strong>

                      <p>
                        {record.dateLabel} · {record.reportName}
                      </p>
                    </div>

                    <span className="analytics-view-details">
                      <Eye size={15} />
                      View details
                    </span>
                  </button>
                ))}
            </div>
          </div>

          <div className="disclaimer analytics-disclaimer">
            <HeartPulse size={17} />

            <p>
              Measurements are extracted from available PDF source
              text and may be incomplete or inaccurate. General
              adult reference guidance is not a substitute for
              laboratory-specific intervals. Haemoglobin ranges
              vary by sex and individual factors. Fasting glucose
              guidance applies only when fasting is documented.
              Consult a qualified healthcare professional for
              interpretation.
            </p>
          </div>
        </>
      )}

      {selectedMeasurement && (
        <MeasurementDetails
          measurement={selectedMeasurement}
          onClose={() => setSelectedMeasurement(null)}
        />
      )}
    </div>
  );
}

export default HealthAnalytics;
