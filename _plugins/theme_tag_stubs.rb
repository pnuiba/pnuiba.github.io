module IbaThemeTagStubs
  class Noop < Liquid::Tag
    def render(_context) = ""
  end
end

%w[bibliography toc social_links].each { |name| Liquid::Template.register_tag(name, IbaThemeTagStubs::Noop) }
