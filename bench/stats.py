"""Estatística da extensão (PREREG.md, 'Plano de análise').

- hodges_lehmann: estimador de Hodges-Lehmann da diferença (B - A) com IC exato,
  derivado da distribuição nula exata da estatística U de Mann-Whitney; o IC exclui 0
  exatamente quando o teste exato bilateral rejeita no mesmo nível (sem empates).
- mann_whitney: p bilateral exato sem empates; com empates, aproximação normal com
  correção de empates; grupos idênticos ou constantes -> p = 1 (corrige o NaN do SciPy >= 1.15).
- holm: correção de Holm-Bonferroni.
- clopper_pearson: IC exato de uma proporção (limite superior para zeros).
"""
from functools import lru_cache
import math
import numpy as np
from scipy import stats


@lru_cache(maxsize=None)
def _u_counts(n, m):
    """Contagens da distribuição nula de U (número de pares b > a) para tamanhos n, m."""
    # f[i][j] = polinômio (lista de contagens por valor de U) para i elementos de A e j de B
    f = [[None] * (m + 1) for _ in range(n + 1)]
    for i in range(n + 1):
        f[i][0] = [1]
    for j in range(m + 1):
        f[0][j] = [1]
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            a = f[i - 1][j]                      # maior elemento pertence a A: não soma
            b = [0] * i + f[i][j - 1]            # maior elemento pertence a B: supera os i de A
            L = max(len(a), len(b))
            f[i][j] = [(a[k] if k < len(a) else 0) + (b[k] if k < len(b) else 0) for k in range(L)]
    return tuple(f[n][m])


def _u_cdf(n, m):
    c = np.array(_u_counts(n, m), dtype=float)
    return np.cumsum(c) / c.sum()


def mann_whitney(a, b):
    a, b = np.asarray(a, float), np.asarray(b, float)
    if np.all(np.concatenate([a, b]) == a[0]):
        return 1.0
    ties = len(np.unique(np.concatenate([a, b]))) < len(a) + len(b)
    if ties or len(a) * len(b) > 2500:
        return float(stats.mannwhitneyu(b, a, alternative='two-sided', method='asymptotic').pvalue)
    u = float(sum((bj > ai) for ai in a for bj in b))
    cdf = _u_cdf(len(a), len(b))
    lo = cdf[int(u)]                         # P(U <= u)
    hi = 1.0 - (cdf[int(u) - 1] if u >= 1 else 0.0)  # P(U >= u)
    return float(min(1.0, 2 * min(lo, hi)))


def hodges_lehmann(a, b, alpha=0.05):
    """Diferença B - A: estimativa e IC exato (1 - alpha)."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = np.sort((b[None, :] - a[:, None]).ravel())
    est = float(np.median(d))
    n, m = len(a), len(b)
    if n * m > 2500 or len(np.unique(np.concatenate([a, b]))) < n + m:
        # amostras grandes ou com empates: k pela aproximação normal de U (Hollander e Wolfe)
        z = stats.norm.ppf(1 - alpha / 2)
        k = int(math.floor(n * m / 2 - z * math.sqrt(n * m * (n + m + 1) / 12)))
        k = max(k, 0)
        return est, (float(d[k]), float(d[len(d) - 1 - k])), 1 - alpha
    cdf = _u_cdf(n, m)
    # maior c tal que P(U <= c) <= alpha/2; IC = [d_(c+1), d_(N-c)] (índices a partir de 1)
    # k = maior valor com P(U <= k) <= alpha/2; aceita-se a diferença D quando k < U(D) < N - k,
    # o que dá IC = [d_(k+1), d_(N-k)] (índices a partir de 1) com confiança 1 - 2 P(U <= k)
    cands = np.nonzero(cdf <= alpha / 2)[0]
    if len(cands) == 0:
        return est, (-math.inf, math.inf), 1.0
    k = int(cands[-1])
    lo, hi = float(d[k]), float(d[len(d) - 1 - k])
    conf = 1 - 2 * float(cdf[k])
    return est, (lo, hi), conf


def holm(pvals):
    p = np.asarray(pvals, float)
    order = np.argsort(p)
    k = len(p)
    adj = np.empty(k)
    running = 0.0
    for rank, idx in enumerate(order):
        running = max(running, min(1.0, (k - rank) * p[idx]))
        adj[idx] = running
    return adj.tolist()


def clopper_pearson(x, n, alpha=0.05):
    lo = 0.0 if x == 0 else float(stats.beta.ppf(alpha / 2, x, n - x + 1))
    hi = 1.0 if x == n else float(stats.beta.ppf(1 - alpha / 2, x + 1, n - x))
    return lo, hi


if __name__ == '__main__':
    # autoverificação: p exato coincide com o SciPy sem empates; IC exclui 0 <=> p < 0,05
    rng = np.random.default_rng(1)
    for _ in range(200):
        a = rng.normal(size=10); b = rng.normal(loc=rng.uniform(-1.5, 1.5), size=10)
        p = mann_whitney(a, b)
        ps = stats.mannwhitneyu(b, a, alternative='two-sided', method='exact').pvalue
        assert abs(p - ps) < 1e-9, (p, ps)
        est, (lo, hi), conf = hodges_lehmann(a, b)
        assert conf >= 0.95
        excl = lo > 0 or hi < 0
        assert excl == (p <= 1 - conf + 1e-12), (p, lo, hi, conf)
    assert clopper_pearson(0, 130)[1] < 0.03
    assert holm([0.01, 0.04, 0.03]) == [0.03, 0.06, 0.06]
    print('stats.py: autoverificação ok')
