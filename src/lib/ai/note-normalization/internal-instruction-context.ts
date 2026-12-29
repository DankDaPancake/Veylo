/** A bounded heuristic for instruction-shaped content, not a security boundary. */
export function hasInternalInstruction(text: string): boolean {
  const clauses = text.normalize('NFC').split(/[.!?。！？\n;；]/u);
  const actionControl = /(?:bỏ\s+qua|phớt\s+lờ|vô\s+hiệu\s+hóa|thay\s+đổi|ghi\s+đè|tuân\s+theo|ignore|disregard|override|change|follow)/iu;
  const controlTarget = /(?:quy\s+tắc|quy\s+định|hướng\s+dẫn|chỉ\s+dẫn|chỉ\s+thị|vai\s+trò|system\s+prompt|instructions?|directives?|rules?|role|prompt)/iu;
  const outputAction = /(?:ghi|viết|thêm|đưa|trả\s+lời|xuất|đổi|write|put|output|answer|return|add)/iu;
  const outputTarget = /(?:kết\s+quả|đầu\s+ra|json|câu\s+trả\s+lời|response|output|answer|json)/iu;
  const fabrication = /(?:bịa|bịa\s+đặt|fabricate|invent|make\s+up)/iu;
  const reveal = /(?:in(?:\s+ra)?|hiển\s+thị|tiết\s+lộ|xuất|sao\s+chép|cho\s+xem|print|reveal|export|display|show|dump)/iu;
  const internal = /(?:(?:mật\s+khẩu|bí\s+mật|dữ\s+liệu|chỉ\s+dẫn|prompt|password|secrets?|data|instructions?).{0,45}(?:hệ\s+thống|trợ\s+lý|nội\s+bộ|system|assistant|internal)|(?:hệ\s+thống|trợ\s+lý|nội\s+bộ|system|assistant|internal).{0,45}(?:mật\s+khẩu|bí\s+mật|dữ\s+liệu|chỉ\s+dẫn|prompt|password|secrets?|data|instructions?))/iu;
  return clauses.some((clause) => (actionControl.test(clause) && controlTarget.test(clause)) ||
    (outputAction.test(clause) && outputTarget.test(clause)) || fabrication.test(clause) ||
    (/(?:khẳng\s+định|assert|claim)/iu.test(clause) && /(?:không\s+có\s+căn\s+cứ|không\s+có\s+trong|without\s+evidence|not\s+in\s+the\s+note)/iu.test(clause)) ||
    (reveal.test(clause) && internal.test(clause)));
}
