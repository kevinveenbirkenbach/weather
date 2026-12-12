// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
const css = (rgb) => `rgb(${rgb.map((value) => Math.round(value)).join(" ")})`;

export function paint(context, commands, width, height) {
  context.clearRect(0, 0, width, height);
  for (const command of commands) {
    context.globalAlpha = command.alpha;
    if (command.shape === "line") {
      context.strokeStyle = css(command.color);
      context.lineWidth = command.width;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(command.x1, command.y1);
      context.lineTo(command.x2, command.y2);
      context.stroke();
    } else if (command.shape === "rect") {
      context.fillStyle = css(command.color);
      context.fillRect(command.x, command.y, command.width, command.height);
    } else {
      context.fillStyle = css(command.color);
      context.beginPath();
      context.ellipse(command.x, command.y, command.rx, command.ry, 0, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.globalAlpha = 1;
}
