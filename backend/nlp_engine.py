import logging
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

logger = logging.getLogger("petrodesk_backend")

class NLPEngine:
    def __init__(self):
        self.analyzer = SentimentIntensityAnalyzer()
        logger.info("Phase 3: NLP Engine initialized (VADER).")

    def compute_sentiment_score(self, text: str) -> float:
        """
        Computes sentiment using VADER.
        Returns a compound score between -1.0 (extreme negative) and 1.0 (extreme positive).
        """
        if not text or not isinstance(text, str):
            return 0.0
            
        try:
            scores = self.analyzer.polarity_scores(text)
            return float(scores.get("compound", 0.0))
        except Exception as e:
            logger.error(f"Error computing sentiment: {e}")
            return 0.0

    def analyze_news_feed(self, news_items: list) -> float:
        """
        Aggregates sentiment across a list of news dictionaries (which have 'title' and/or 'description').
        Returns a time-decayed or weighted average sentiment score for the current regime factor.
        """
        if not news_items:
            return 0.0
            
        total_score = 0.0
        valid_items = 0
        
        for item in news_items:
            text_to_analyze = item.get("title", "") + ". " + item.get("description", "")
            if len(text_to_analyze) > 5:
                score = self.compute_sentiment_score(text_to_analyze)
                total_score += score
                valid_items += 1
                
        if valid_items == 0:
            return 0.0
            
        return total_score / valid_items
