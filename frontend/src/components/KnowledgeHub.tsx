
import { useMemo, useState } from "react";
import {
  Search,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Clock,
  HeartPulse,
  Apple,
  Brain,
  Activity,
  ShieldCheck,
  Moon,
  Dumbbell,
  ChevronRight,
  ExternalLink,
  GraduationCap,
} from "lucide-react";

type Article = {
  id: number;
  title: string;
  description: string;
  category: string;
  readTime: string;
  icon: typeof HeartPulse;
  content: string[];
  source: string;
  sourceUrl: string;
};

const articles: Article[] = [
  {
    id: 1,
    title: "Understanding Your Blood Test Report",
    description:
      "Learn about common blood test measurements and what they generally represent.",
    category: "Medical Basics",
    readTime: "5 min read",
    icon: Activity,
    content: [
      "Blood tests provide information about different aspects of your health. Healthcare professionals use these measurements alongside your medical history and symptoms.",
      "A complete blood count (CBC) measures components such as red blood cells, white blood cells and platelets.",
      "Blood glucose tests measure the amount of glucose in your blood. Results can depend on whether you have fasted and the type of test performed.",
      "Cholesterol tests measure different types of fats in your blood. Your healthcare professional can interpret these values in the context of your overall cardiovascular risk.",
      "Important: A single laboratory result cannot establish a diagnosis. Always discuss your results with a qualified healthcare professional."
    ],
    source: "MedlinePlus",
    sourceUrl: "https://medlineplus.gov/lab-tests/"
  },
  {
    id: 2,
    title: "Building Healthy Eating Habits",
    description:
      "Explore the basics of balanced nutrition and everyday food choices.",
    category: "Nutrition",
    readTime: "4 min read",
    icon: Apple,
    content: [
      "A balanced eating pattern includes a variety of fruits, vegetables, whole grains, protein sources and other nutritious foods.",
      "Try to include different colours of vegetables and fruits in your meals to enjoy a variety of nutrients.",
      "Choose water regularly and pay attention to your body's hunger and fullness signals.",
      "Small, sustainable changes to eating habits are often easier to maintain than restrictive diets.",
      "Individual nutritional needs vary. Seek advice from a qualified dietitian when you need personalised guidance."
    ],
    source: "WHO",
    sourceUrl: "https://www.who.int/news-room/fact-sheets/detail/healthy-diet"
  },
  {
    id: 3,
    title: "The Importance of Quality Sleep",
    description:
      "Understand how sleep supports physical health, memory and daily functioning.",
    category: "Wellness",
    readTime: "4 min read",
    icon: Moon,
    content: [
      "Sleep is an important part of maintaining physical and mental well-being.",
      "Consistent sleep and wake times can help establish a regular sleep routine.",
      "A comfortable, quiet and dark sleeping environment may support better sleep.",
      "Limiting caffeine later in the day and reducing screen use before bedtime may help some people.",
      "Persistent sleep difficulties deserve attention from a healthcare professional."
    ],
    source: "CDC",
    sourceUrl: "https://www.cdc.gov/sleep/"
  },
  {
    id: 4,
    title: "Benefits of Regular Physical Activity",
    description:
      "Discover how regular movement contributes to overall health and well-being.",
    category: "Fitness",
    readTime: "5 min read",
    icon: Dumbbell,
    content: [
      "Regular physical activity supports cardiovascular health, muscle strength and overall well-being.",
      "Walking, cycling, swimming, dancing and other activities can contribute to a more active lifestyle.",
      "Adults are generally encouraged to aim for 150 to 300 minutes of moderate-intensity aerobic activity per week, according to WHO guidance.",
      "Start at a comfortable level and gradually increase activity based on your abilities.",
      "If you have a health condition or concerns about exercise, seek professional guidance before making major changes."
    ],
    source: "WHO",
    sourceUrl: "https://www.who.int/news-room/fact-sheets/detail/physical-activity"
  },
  {
    id: 5,
    title: "Understanding Mental Well-being",
    description:
      "Learn about everyday practices that can support emotional well-being.",
    category: "Mental Health",
    readTime: "5 min read",
    icon: Brain,
    content: [
      "Mental well-being is an important part of overall health and affects how people think, feel and interact with others.",
      "Maintaining social connections and making time for activities you enjoy can support well-being.",
      "Regular movement, sufficient sleep and relaxation practices may help manage everyday stress.",
      "It is okay to ask for support when emotional difficulties become overwhelming.",
      "A qualified mental health professional can provide appropriate support and guidance."
    ],
    source: "WHO",
    sourceUrl: "https://www.who.int/health-topics/mental-health"
  },
  {
    id: 6,
    title: "Preventive Healthcare and Health Checkups",
    description:
      "Understand why preventive care and routine health discussions matter.",
    category: "Prevention",
    readTime: "4 min read",
    icon: ShieldCheck,
    content: [
      "Preventive healthcare focuses on maintaining health and identifying potential concerns early.",
      "Routine health checkups can help healthcare professionals understand your health history and risk factors.",
      "Recommended screenings depend on factors such as age, family history and individual health circumstances.",
      "Vaccination is another important part of preventive healthcare.",
      "Ask your healthcare professional which screenings and preventive services are appropriate for you."
    ],
    source: "CDC",
    sourceUrl: "https://www.cdc.gov/chronic-disease/prevention/"
  }
];

const categories = [
  "All",
  "Medical Basics",
  "Nutrition",
  "Wellness",
  "Fitness",
  "Mental Health",
  "Prevention"
];

export default function KnowledgeHub() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [bookmarks, setBookmarks] = useState<number[]>(() => {
    try {
      return JSON.parse(
        localStorage.getItem("mediassist_knowledge_bookmarks") || "[]"
      );
    } catch {
      return [];
    }
  });
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [showBookmarks, setShowBookmarks] = useState(false);

  const filteredArticles = useMemo(() => {
    return articles.filter((article) => {
      const matchesCategory =
        category === "All" || article.category === category;

      const matchesSearch =
        article.title.toLowerCase().includes(search.toLowerCase()) ||
        article.description.toLowerCase().includes(search.toLowerCase());

      const matchesBookmarks =
        !showBookmarks || bookmarks.includes(article.id);

      return matchesCategory && matchesSearch && matchesBookmarks;
    });
  }, [search, category, bookmarks, showBookmarks]);

  const toggleBookmark = (id: number) => {
    const updated = bookmarks.includes(id)
      ? bookmarks.filter((item) => item !== id)
      : [...bookmarks, id];

    setBookmarks(updated);
    localStorage.setItem(
      "mediassist_knowledge_bookmarks",
      JSON.stringify(updated)
    );
  };

  if (selectedArticle) {
    const Icon = selectedArticle.icon;

    return (
      <section className="knowledge-hub">
        <button
          className="kh-back-button"
          onClick={() => setSelectedArticle(null)}
        >
          ← Back to Knowledge Hub
        </button>

        <article className="kh-detail-card">
          <div className="kh-detail-icon">
            <Icon size={30} />
          </div>

          <span className="kh-category-label">
            {selectedArticle.category}
          </span>

          <h1>{selectedArticle.title}</h1>

          <p className="kh-detail-description">
            {selectedArticle.description}
          </p>

          <div className="kh-meta">
            <span><Clock size={15} /> {selectedArticle.readTime}</span>
            <span><BookOpen size={15} /> Educational article</span>
          </div>

          <div className="kh-article-content">
            {selectedArticle.content.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>

          <div className="kh-source">
            <strong>Reference source: {selectedArticle.source}</strong>
            <a
              href={selectedArticle.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Visit official resource <ExternalLink size={14} />
            </a>
          </div>

          <button
            className="kh-bookmark-button"
            onClick={() => toggleBookmark(selectedArticle.id)}
          >
            {bookmarks.includes(selectedArticle.id) ? (
              <><BookmarkCheck size={17} /> Saved</>
            ) : (
              <><Bookmark size={17} /> Save article</>
            )}
          </button>

          <p className="kh-disclaimer">
            This article is for educational purposes only. It does not replace
            professional medical advice, diagnosis or treatment.
          </p>
        </article>
      </section>
    );
  }

  return (
    <section className="knowledge-hub">
      <div className="kh-header">
        <div>
          <div className="kh-eyebrow">
            <GraduationCap size={17} /> LEARN AND EXPLORE
          </div>
          <h1>Knowledge Hub</h1>
          <p>
            Explore trusted health information and build healthier habits
            through learning.
          </p>
        </div>
        <div className="kh-header-icon">
          <BookOpen size={34} />
        </div>
      </div>

      <div className="kh-search-card">
        <div className="kh-search-box">
          <Search size={19} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search health articles, nutrition, wellness..."
          />
        </div>

        <button
          className={`kh-bookmarks-toggle ${showBookmarks ? "active" : ""}`}
          onClick={() => setShowBookmarks(!showBookmarks)}
        >
          <Bookmark size={17} />
          Saved ({bookmarks.length})
        </button>
      </div>

      <div className="kh-category-list">
        {categories.map((item) => (
          <button
            key={item}
            className={`kh-category-button ${category === item ? "active" : ""}`}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="kh-results-heading">
        <div>
          <h2>{showBookmarks ? "Saved Articles" : "Explore Articles"}</h2>
          <p>{filteredArticles.length} articles available</p>
        </div>
      </div>

      {filteredArticles.length > 0 ? (
        <div className="kh-article-grid">
          {filteredArticles.map((article) => {
            const Icon = article.icon;
            const saved = bookmarks.includes(article.id);

            return (
              <article className="kh-article-card" key={article.id}>
                <div className="kh-card-top">
                  <div className="kh-card-icon">
                    <Icon size={23} />
                  </div>
                  <button
                    className={`kh-save-icon ${saved ? "saved" : ""}`}
                    onClick={() => toggleBookmark(article.id)}
                    aria-label={saved ? "Remove bookmark" : "Save article"}
                  >
                    {saved ? (
                      <BookmarkCheck size={19} />
                    ) : (
                      <Bookmark size={19} />
                    )}
                  </button>
                </div>

                <span className="kh-category-label">
                  {article.category}
                </span>

                <h3>{article.title}</h3>
                <p className="kh-card-description">
                  {article.description}
                </p>

                <div className="kh-card-footer">
                  <span><Clock size={14} /> {article.readTime}</span>
                  <button onClick={() => setSelectedArticle(article)}>
                    Read article <ChevronRight size={16} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="kh-empty-state">
          <BookOpen size={35} />
          <h3>No articles found</h3>
          <p>Try another search or category.</p>
          <button
            onClick={() => {
              setSearch("");
              setCategory("All");
              setShowBookmarks(false);
            }}
          >
            Clear filters
          </button>
        </div>
      )}

      <div className="kh-disclaimer">
        <ShieldCheck size={19} />
        <p>
          <strong>Health information notice:</strong> Knowledge Hub content
          provides general education only. It is not a substitute for
          professional medical advice, diagnosis or treatment. Consult a
          qualified healthcare professional for personal medical concerns.
        </p>
      </div>
    </section>
  );
}
