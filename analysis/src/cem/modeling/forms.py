"""Encoders for the multi-label `aggression_forms` column (a list of "Category - Form")."""

from collections import Counter
from collections.abc import Sequence

import numpy as np
from sklearn.base import BaseEstimator, TransformerMixin

SEPARATOR = " - "
NO_FORM = "no_form"


def category_of(form: str) -> str:
    return form.split(SEPARATOR, 1)[0]


def _as_rows(X) -> Sequence[Sequence[str]]:
    """The ColumnTransformer hands over a one-column frame or a Series of lists."""
    column = X.iloc[:, 0] if hasattr(X, "iloc") and getattr(X, "ndim", 1) == 2 else X
    return list(column)


class FormsEncoder(TransformerMixin, BaseEstimator):
    """Multi-hot form indicators plus a flag for records with no form marked.

    The vocabulary comes from `fit` only, so a form first seen at prediction time is ignored
    instead of leaking into the feature space.
    """

    def fit(self, X, y=None):
        self.vocabulary_ = sorted({form for forms in _as_rows(X) for form in forms})
        self._index = {form: i for i, form in enumerate(self.vocabulary_)}
        return self

    def transform(self, X):
        rows = _as_rows(X)
        out = np.zeros((len(rows), len(self.vocabulary_) + 1), dtype=np.float32)
        for i, forms in enumerate(rows):
            if len(forms) == 0:
                out[i, -1] = 1.0
            for form in forms:
                j = self._index.get(form)
                if j is not None:
                    out[i, j] = 1.0
        return out

    def get_feature_names_out(self, input_features=None):
        return np.array([*self.vocabulary_, NO_FORM], dtype=object)


class FormsCategoryCounts(TransformerMixin, BaseEstimator):
    """Number of marked forms per category; far fewer columns than the multi-hot variant."""

    def fit(self, X, y=None):
        self.categories_ = sorted({category_of(f) for forms in _as_rows(X) for f in forms})
        self._index = {c: i for i, c in enumerate(self.categories_)}
        return self

    def transform(self, X):
        rows = _as_rows(X)
        out = np.zeros((len(rows), len(self.categories_)), dtype=np.float32)
        for i, forms in enumerate(rows):
            for category, count in Counter(category_of(f) for f in forms).items():
                j = self._index.get(category)
                if j is not None:
                    out[i, j] = count
        return out

    def get_feature_names_out(self, input_features=None):
        return np.array(self.categories_, dtype=object)
