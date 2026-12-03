import sys
from PIL import Image
from transformers import AutoProcessor, AutoModelForImageTextToText
import torch

model_id = "HuggingFaceTB/SmolVLM-500M-Instruct"
processor = AutoProcessor.from_pretrained(model_id, local_files_only=True)
model = AutoModelForImageTextToText.from_pretrained(model_id, local_files_only=True, torch_dtype=torch.float32)
for file in sys.argv[1:]:
    image = Image.open(file).convert("RGB")
    prompt = "Describe this luxury watch product render in detail. Note watch orientation, visible components, background, typography, and obvious visual defects."
    messages = [{"role": "user", "content": [{"type": "image"}, {"type": "text", "text": prompt}]}]
    text = processor.apply_chat_template(messages, add_generation_prompt=True)
    inputs = processor(text=text, images=[image], return_tensors="pt")
    output = model.generate(**inputs, max_new_tokens=140)
    answer = processor.batch_decode(output, skip_special_tokens=True)[0]
    print(f"\n=== {file} ===\n{answer.split('Assistant:')[-1].strip()}")
