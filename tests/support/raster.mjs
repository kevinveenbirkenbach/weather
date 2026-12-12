const decode = (value) => {
  const channel = Math.min(1, Math.max(0, value / 255));
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
};

export function relative(rgb) {
  const [r, g, b] = rgb.map(decode);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function ratio(first, second) {
  const [high, low] = [relative(first), relative(second)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

export function rasterize(commands, width, height) {
  const stacks = Array.from({length: width * height}, () => []);
  for (const command of commands) {
    const paint = (x, y) => {
      if (x >= 0 && x < width && y >= 0 && y < height) {
        stacks[y * width + x].push([command.color, command.alpha]);
      }
    };
    if (command.shape === "rect") {
      for (let y = Math.max(0, Math.floor(command.y)); y < Math.min(height, Math.ceil(command.y + command.height)); y += 1) {
        for (let x = Math.max(0, Math.floor(command.x)); x < Math.min(width, Math.ceil(command.x + command.width)); x += 1) {
          paint(x, y);
        }
      }
    } else if (command.shape === "line") {
      const reach = command.width / 2;
      const [dx, dy] = [command.x2 - command.x1, command.y2 - command.y1];
      const span = dx * dx + dy * dy;
      for (let y = Math.floor(Math.min(command.y1, command.y2) - reach); y <= Math.ceil(Math.max(command.y1, command.y2) + reach); y += 1) {
        for (let x = Math.floor(Math.min(command.x1, command.x2) - reach); x <= Math.ceil(Math.max(command.x1, command.x2) + reach); x += 1) {
          const along = span === 0 ? 0 : Math.min(1, Math.max(0, ((x + 0.5 - command.x1) * dx + (y + 0.5 - command.y1) * dy) / span));
          if (Math.hypot(x + 0.5 - command.x1 - along * dx, y + 0.5 - command.y1 - along * dy) <= reach) {
            paint(x, y);
          }
        }
      }
    } else {
      for (let y = Math.floor(command.y - command.ry); y <= Math.ceil(command.y + command.ry); y += 1) {
        for (let x = Math.floor(command.x - command.rx); x <= Math.ceil(command.x + command.rx); x += 1) {
          if (((x + 0.5 - command.x) / command.rx) ** 2 + ((y + 0.5 - command.y) / command.ry) ** 2 <= 1) {
            paint(x, y);
          }
        }
      }
    }
  }
  return {stacks, width, height};
}

export function skyRow(look, y, height) {
  const share = (y + 0.5) / height;
  return look.top.map((value, index) => value + (look.bottom[index] - value) * share);
}

export function pixel(sky, stack, colors) {
  let color = sky;
  for (const [value, alpha] of stack) {
    const paint = typeof value === "string" ? colors[value] : value;
    color = color.map((channel, index) => paint[index] * alpha + channel * (1 - alpha));
  }
  return color;
}

export function picture(raster, look, colors) {
  return raster.stacks.map((stack, index) => pixel(skyRow(look, Math.floor(index / raster.width), raster.height), stack, colors).map(Math.round));
}

export function meanLuminance(raster, look, colors) {
  return picture(raster, look, colors).reduce((sum, color) => sum + relative(color), 0) / raster.stacks.length;
}
