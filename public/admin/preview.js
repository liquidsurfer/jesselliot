/* Preview pane for the editor. It shows the fields Jess is editing. It is not the built site. */
(function () {
	var h = window.h;

	function text(data, key) {
		var value = data && data.get(key);
		return value == null ? '' : String(value);
	}

	function heading(label) {
		var pending = String(label).trim() === '[TO WRITE]';
		return h(
			'h1',
			{
				style: {
					fontFamily: 'Georgia, serif',
					fontWeight: 400,
					fontSize: '40px',
					color: pending ? '#9a9186' : '#1c1916',
				},
			},
			label,
		);
	}

	function frame(children) {
		return h(
			'div',
			{ style: { padding: '28px', maxWidth: '720px', fontFamily: 'Georgia, serif', color: '#1c1916' } },
			children,
		);
	}

	CMS.registerPreviewTemplate('projects', function (props) {
		var data = props.entry.get('data');
		return frame([
			heading(text(data, 'title')),
			h('p', { style: { color: '#6b635a' } }, [text(data, 'client'), text(data, 'location'), text(data, 'yearStart')].filter(Boolean).join(' · ')),
			text(data, 'pull') ? h('blockquote', null, text(data, 'pull')) : null,
			props.widgetFor('body'),
			props.widgetFor('cover'),
		]);
	});

	CMS.registerPreviewTemplate('about', function (props) {
		var data = props.entry.get('data');
		return frame([
			heading(text(data, 'title')),
			h('p', { style: { textTransform: 'uppercase' } }, text(data, 'lede')),
			props.widgetFor('body'),
			h('p', null, text(data, 'interviewLabel')),
			props.widgetFor('portrait'),
		]);
	});

	CMS.registerPreviewTemplate('contact', function (props) {
		var data = props.entry.get('data');
		return frame([
			h('p', { style: { letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: '12px' } }, text(data, 'eyebrow')),
			heading(text(data, 'heading')),
		]);
	});

	CMS.registerPreviewTemplate('projectsIndex', function (props) {
		var data = props.entry.get('data');
		return frame([
			h('p', { style: { letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: '12px' } }, text(data, 'eyebrow')),
			heading(text(data, 'heading')),
		]);
	});

	CMS.registerPreviewTemplate('graphicsPage', function (props) {
		var data = props.entry.get('data');
		return frame([
			heading(text(data, 'title')),
			h('p', null, text(data, 'subtitle')),
		]);
	});

	CMS.init();
})();
