"""Plain-language statements the report carries next to the numbers."""

LIMITATIONS = [
    "The target is the CEM staff's risk assessment, so a model reproduces that assessment; it "
    "does not predict future harm or outcomes.",
    "Not valid for individual decisions: effects are small, the data are an administrative "
    "registry, and the analysis supports group-level description only.",
    "Repeat attendees (Reingreso, Reincidente, Continuador) violate independence: there is no "
    "person identifier, so the same woman can sit in several folds and CV scores are optimistic.",
    "Distribution shift by year: the test set is the later year (out of time), so a gap between "
    "CV and test scores mixes overfitting with real change in the registry.",
    "Hyperparameters were chosen with the same CV folds used in the Nadeau-Bengio test, which "
    "favours the more flexible grids; the test set was never used to choose anything.",
    "class_weight='balanced' (all models except KNN) shifts predicted probabilities away from "
    "the real class shares, so calibration is descriptive and not a base-rate estimate.",
    "Permutation importance splits credit between strongly associated columns (for example "
    "prior_complaint and prior_protection), so each can look less important than the pair is.",
    "Observational registry data: associations only, no causal reading of any coefficient.",
]

CLASS_WEIGHT = {
    "knn": "none: KNN has no class weighting, so minority classes get no extra vote weight",
    "random_forest": "balanced",
    "logistic_regression": "balanced",
    "hist_gradient_boosting": "balanced",
}

PREPROCESSING = {
    "knn": (
        "One-hot (rare levels pooled, unseen ignored) for categoricals and month, standardized "
        "age, forms as multi-hot or per-category counts; fitted inside each training fold."
    ),
    "logistic_regression": (
        "Same as KNN: one-hot with pooled rare levels, standardized age, multi-hot forms. "
        "Education is one-hot so no equal spacing between levels is assumed."
    ),
    "random_forest": (
        "Integer codes for categoricals and month, education coded by the declared ladder with "
        "'Básica especial' after it, raw age, multi-hot forms; unseen levels become missing."
    ),
    "hist_gradient_boosting": (
        "Same codes as the forest, with the nominal columns declared categorical so splits "
        "group levels natively."
    ),
}

DEPARTMENT_POLICY = (
    "'Sin información' is kept as a category: dropping rows was not needed because one-hot "
    "pools it with other rare levels and ordinal codes give it its own level."
)
