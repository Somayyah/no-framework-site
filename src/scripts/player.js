(function () {
  var btn = document.querySelector('.player-btn');
  var audio = document.getElementById('track');
  if (!btn || !audio) return;

  var playing = false;
  btn.addEventListener('click', function () {
    if (playing) { audio.pause(); }
    else { audio.play(); }
    playing = !playing;
  });
})();