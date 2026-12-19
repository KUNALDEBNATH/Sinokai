Empty on purpose.

Run the training pipeline in `../../training/` (see its README / the
top-level README) to produce:

- `weights_int8.npz`
- `config.json`
- `tokenizer.json`

and put all three here. `guide/views.py` checks for them at first
request; if they're missing, the service still runs and answers from
retrieved company text directly (see `GuideService(model=None)` in
`guide_service.py`), it just skips the LLM generation step.
