"""Entraîne le vocabulaire de base et l'exporte pour le téléphone (models/base.json + base.bin).

Réseau : convolutions temporelles (le mouvement image par image) + normalisation + résidus,
puis moyenne et maximum dans le temps, puis une couche de décision.

Validation par SIGNEUR : les personnes du jeu de test ne sont jamais vues à l'entraînement,
c'est la seule mesure honnête de ce que vivra un nouvel utilisateur.

Usage : python train.py donnees_prefixe --out ../models --name "LSFB" --lang LSF --texts data/lsfb_textes.json
"""
import argparse, json, os, numpy as np, torch, torch.nn as nn

ap = argparse.ArgumentParser()
ap.add_argument('data'); ap.add_argument('--out', default='models'); ap.add_argument('--name', default='Base')
ap.add_argument('--lang', default='LSF'); ap.add_argument('--texts', default=None)
ap.add_argument('--epochs', type=int, default=30); ap.add_argument('--hidden', type=int, default=192)
ap.add_argument('--test-frac', type=float, default=0.15); ap.add_argument('--f16', action='store_true')
ap.add_argument('--no-aug', action='store_true', help='entraînement rapide : sans les variantes augmentées')
ap.add_argument('--holdout', type=int, default=0, help='expérience : K signes jamais vus à l\'entraînement')
ap.add_argument('--final', action='store_true', help='après évaluation, réentraîne sur tous les signeurs')
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
torch.manual_seed(0); np.random.seed(0); torch.set_num_threads(4)

meta = json.load(open(a.data + '.meta.json'))
X = np.fromfile(a.data + '.X.f32', dtype=np.float32).reshape(-1, meta['D'])
y = np.array(meta['y']); signers = np.array(meta['signers']); aug = np.array(meta['aug'], bool)
labels = meta['labels']; C = len(labels)
N = 28; DIM = meta['D'] // (2 * N)

us = sorted(set(signers)); rng = np.random.default_rng(0); rng.shuffle(us)
test_s = set(us[:max(1, int(len(us) * a.test_frac))])
te = np.array([s in test_s for s in signers]) & ~aug
tr = np.array([s not in test_s for s in signers])
if a.no_aug: tr &= ~aug
if a.holdout:
    cand = [i for i, g in enumerate(labels) if g != '_FOND']; hr = np.random.default_rng(1); hr.shuffle(cand)
    held = set(cand[:a.holdout]); tr &= ~np.isin(y, list(held)); te &= ~np.isin(y, list(held))
    os.makedirs(a.out, exist_ok=True); json.dump(sorted(labels[i] for i in held), open(f'{a.out}/holdout.json', 'w'), ensure_ascii=False)
split = f'par signeur ({len(test_s)} signeurs jamais vus sur {len(us)})'

def chan(Z):  # [n, 2*N*DIM] (position puis vitesse, image par image) -> [n, 2*DIM, N]
    return torch.tensor(Z.reshape(-1, 2, N, DIM).transpose(0, 1, 3, 2).reshape(-1, 2 * DIM, N))

class Net(nn.Module):
    def __init__(s, h):
        super().__init__()
        s.din = nn.Dropout(0.1); s.d = nn.Dropout(0.3)
        s.convs = nn.ModuleList([nn.Conv1d(2 * DIM, h, 5, padding=2), nn.Conv1d(h, h, 5, padding=2), nn.Conv1d(h, h, 3, padding=2, dilation=2)])
        s.norms = nn.ModuleList([nn.GroupNorm(1, h) for _ in range(3)])
        s.fc = nn.Linear(2 * h, C)
    def forward(s, x):
        x = s.din(x)
        for i, (c, n) in enumerate(zip(s.convs, s.norms)):
            z = torch.relu(n(c(x))); x = z if i == 0 else z + x
            x = s.d(x)
        return s.fc(torch.cat([x.mean(2), x.amax(2)], 1))

def train(mask, evaluate_mask=None):
    mean = X[mask].mean(0); std = X[mask].std(0) + 1e-3
    Xtr, ytr = chan((X[mask] - mean) / std), torch.tensor(y[mask])
    Xte = chan((X[evaluate_mask] - mean) / std) if evaluate_mask is not None else None
    yte = torch.tensor(y[evaluate_mask]) if evaluate_mask is not None else None
    net = Net(a.hidden)
    opt = torch.optim.AdamW(net.parameters(), lr=2e-3, weight_decay=0.05)
    sch = torch.optim.lr_scheduler.OneCycleLR(opt, 2e-3, total_steps=a.epochs * (len(ytr) // 256 + 1))
    lf = nn.CrossEntropyLoss(label_smoothing=0.1); res = None
    for ep in range(a.epochs):
        net.train(); p = torch.randperm(len(ytr))
        for i in range(0, len(p), 256):
            b = p[i:i + 256]; opt.zero_grad(); l = lf(net(Xtr[b]), ytr[b]); l.backward(); opt.step(); sch.step()
        if Xte is not None and (ep % 5 == 4 or ep == a.epochs - 1):
            net.eval()
            with torch.no_grad(): o = net(Xte)
            res = ((o.argmax(1) == yte).float().mean().item(), (o.topk(min(5, C), 1).indices == yte[:, None]).any(1).float().mean().item())
            print(f'époque {ep + 1}: perte {l.item():.3f}  top-1 {res[0]:.1%}  top-5 {res[1]:.1%}', flush=True)
    net.eval(); return net, mean, std, res, Xte

print(f'{C} signes, {tr.sum()} exemples d\'entraînement, {te.sum()} de test, séparation {split}')
net, mean, std, (t1, t5), Xte = train(tr, te)
with torch.no_grad(): ref_logits = net(Xte).numpy()
if '_FOND' in labels:  # reconnaissance continue : fausses alertes et signes manqués
    bg = labels.index('_FOND'); yt = y[te]; pr = ref_logits.argmax(1); isb = yt == bg
    print(f"fond pris pour un signe : {(pr[isb] != bg).mean():.1%} | signes : justes {(pr[~isb] == yt[~isb]).mean():.1%}, pris pour du fond {(pr[~isb] == bg).mean():.1%}", flush=True)
check_x = (Xte[:5].numpy().reshape(5, 2, DIM, N).transpose(0, 1, 3, 2).reshape(5, -1)) * std + mean
with torch.no_grad(): check_p = torch.softmax(net(Xte[:5]), 1).numpy()
if a.final:
    print('réentraînement final sur tous les signeurs…')
    net, mean, std, _, _ = train(np.ones(len(y), bool))

# ---------- export ----------
def export(q):
    blob = bytearray()
    def put(arr):
        off = len(blob); blob.extend(np.ascontiguousarray(arr).tobytes())
        while len(blob) % 4: blob.append(0)
        return off
    def weights(W):  # W [out, ...] -> int8 par sortie, ou float16
        W2 = W.reshape(W.shape[0], -1)
        if q == 'i8':
            sc = np.abs(W2).max(1) / 127 + 1e-12; Wd = np.clip(np.round(W2 / sc[:, None]), -127, 127).astype(np.int8)
        else:
            sc = np.ones(W2.shape[0], np.float32); Wd = W2.astype(np.float16)
        return put(Wd), put(sc.astype(np.float32)), (Wd.astype(np.float32) * sc[:, None]).reshape(W.shape)
    L = []
    for i, (c, n) in enumerate(zip(net.convs, net.norms)):
        W = c.weight.detach().numpy(); w, s, Wq = weights(W)
        L.append({'type': 'conv', 'in': W.shape[1], 'out': W.shape[0], 'k': W.shape[2], 'dil': c.dilation[0], 'pad': c.padding[0], 'q': q,
                  'w': w, 's': s, 'b': put(c.bias.detach().numpy()), 'gn_g': put(n.weight.detach().numpy()), 'gn_b': put(n.bias.detach().numpy()),
                  'res': i > 0, '_W': Wq, '_b': c.bias.detach().numpy(), '_g': n.weight.detach().numpy(), '_gb': n.bias.detach().numpy()})
    W = net.fc.weight.detach().numpy(); w, s, Wq = weights(W)
    L.append({'type': 'dense', 'in': W.shape[1], 'out': W.shape[0], 'q': q, 'w': w, 's': s, 'b': put(net.fc.bias.detach().numpy()), '_W': Wq, '_b': net.fc.bias.detach().numpy()})
    return blob, L, put(mean.astype(np.float32)), put(std.astype(np.float32))

def np_forward(L, Z):  # même calcul que model.js, en numpy
    x = Z
    for e in L:
        if e['type'] == 'conv':
            n, _, T = x.shape; k, d, p = e['k'], e['dil'], e['pad']
            xp = np.pad(x, ((0, 0), (0, 0), (p, p))); Tout = T + 2 * p - d * (k - 1)
            o = np.zeros((n, e['out'], Tout), np.float32)
            for j in range(k): o += np.einsum('oi,nit->not', e['_W'][:, :, j], xp[:, :, j * d:j * d + Tout])
            o += e['_b'][None, :, None]
            mu = o.mean((1, 2), keepdims=True); var = o.var((1, 2), keepdims=True)
            o = (o - mu) / np.sqrt(var + 1e-5) * e['_g'][None, :, None] + e['_gb'][None, :, None]
            o = np.maximum(o, 0); x = o + x if e['res'] else o
        else:
            x = np.concatenate([x.mean(2), x.max(2)], 1) @ e['_W'].T + e['_b']
    return x
Zte = Xte.numpy() if not a.final else None
for q in ('i8', 'f16'):
    blob, L, mo, so = export(q)
    if Zte is None: break
    agree = (np_forward(L, Zte[:2000]).argmax(1) == ref_logits[:2000].argmax(1)).mean()
    print(f'poids {q} : {len(blob) / 1e6:.1f} Mo, même décision que le modèle d\'origine sur {agree:.2%} du test')
    if agree >= 0.995 and not a.f16: break
L = [{k: v for k, v in e.items() if not k.startswith('_')} for e in L]
texts = json.load(open(a.texts)) if a.texts else {}
m = {'name': a.name, 'language': a.lang, 'arch': 'tcn', 'N': N, 'DIM': DIM, 'bin': 'base.bin', 'inDim': X.shape[1], 'mean': mo, 'std': so, 'layers': L,
     'labels': [{'gloss': g, 'text': texts.get(g, g.replace('_', ' ').capitalize())} for g in labels],
     'eval': {'split': split, 'top1': t1, 'top5': t5, 'test_clips': int(te.sum()), 'final_all_signers': a.final}}
open(f'{a.out}/base.bin', 'wb').write(blob); json.dump(m, open(f'{a.out}/base.json', 'w'), ensure_ascii=False)
if not a.final:
    json.dump({'x': check_x.tolist(), 'p': check_p.tolist()}, open(f'{a.out}/check.json', 'w'))
print(f'exporté : {len(blob) / 1e6:.1f} Mo -> {a.out}/base.json, base.bin')
