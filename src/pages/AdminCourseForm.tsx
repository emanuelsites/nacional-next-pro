import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, X, Sparkles, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { createCourse, updateCourse, fetchCourseById, Course, categories } from '@/lib/api';
import ImageUpload from '@/components/admin/ImageUpload';
import RichTextEditor from '@/components/admin/RichTextEditor';
import { supabase } from '@/integrations/supabase/client';

interface LocationDate {
  location: string;
  date: string;
  time: string;
}

export default function AdminCourseForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isEditing = !!id;

  const { data: course, isLoading: isLoadingCourse } = useQuery({
    queryKey: ['course', id],
    queryFn: () => fetchCourseById(id!),
    enabled: isEditing,
  });

  const [formInitialized, setFormInitialized] = useState(!isEditing);
  
  const [formData, setFormData] = useState({
    title: '',
    short_description: '',
    full_description: '',
    content: '',
    category: 'Licitações / Contratos',
    duration: '',
    modality: 'Presencial',
    instructor: '',
    certificate: true,
    image_url: '',
    featured: false,
    active: true,
  });

  const [locationDates, setLocationDates] = useState<LocationDate[]>([
    { location: '', date: '', time: '' }
  ]);

  const [isGeneratingImage, setIsGeneratingImage] = useState(false);

  const handleGenerateImage = async () => {
    if (!formData.title) {
      toast({ title: 'Por favor, preencha o título do curso primeiro', variant: 'destructive' });
      return;
    }

    setIsGeneratingImage(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-course-image', {
        body: {
          courseTitle: formData.title,
          courseCategory: formData.category,
          courseId: id || 'temp-' + Date.now(),
        },
      });

      if (error) throw error;

      if (data?.imageUrl) {
        setFormData({ ...formData, image_url: data.imageUrl });
        toast({ title: 'Imagem gerada com sucesso!' });
      } else {
        throw new Error('Nenhuma imagem gerada');
      }
    } catch (error) {
      console.error('Error generating image:', error);
      toast({ title: 'Erro ao gerar imagem', variant: 'destructive' });
    } finally {
      setIsGeneratingImage(false);
    }
  };

  useEffect(() => {
    if (course && !formInitialized) {
      console.log('Loading course data:', course);
      
      // Parse existing location and date data
      let parsedLocationDates: LocationDate[] = [{ location: '', date: '', time: '' }];

      const extractLegacyTime = (value: string) => {
        const match = value.match(/(?:das|de|às|as)\s+\d{1,2}(?:h\d{0,2})?\s*(?:(?:às|as|a|-)\s*\d{1,2}(?:h\d{0,2})?)?/i);
        return match?.[0] || '';
      };

      const removeLegacyTime = (value: string, time: string) =>
        time ? value.replace(time, '').replace(/\s*[-–—]\s*$/, '').trim() : value;
      
      // Carrega locais e datas em formatos novos e legados.
      try {
        const parsedLocations = course.location?.startsWith('[') ? JSON.parse(course.location) : [course.location || ''];
        const parsedDates = course.course_date?.startsWith('[') || course.course_date?.startsWith('{')
          ? JSON.parse(course.course_date)
          : [course.course_date || ''];
        const locations = Array.isArray(parsedLocations) ? parsedLocations : [parsedLocations];
        const dates = Array.isArray(parsedDates) ? parsedDates : [parsedDates];
        const count = Math.max(locations.length, dates.length, 1);

        parsedLocationDates = Array.from({ length: count }, (_, index) => {
          const locationItem = locations[index] ?? locations[0] ?? '';
          const dateItem = dates[index] ?? dates[0] ?? '';
          const location = typeof locationItem === 'object' ? locationItem.location || '' : locationItem;
          const rawDate = typeof dateItem === 'object' ? dateItem.date || '' : dateItem;
          const legacyTime = extractLegacyTime(rawDate);
          const time = typeof dateItem === 'object' ? dateItem.time || legacyTime : legacyTime;
          return { location, date: removeLegacyTime(rawDate, time), time };
        });
      } catch {
        const rawDate = course.course_date || '';
        const legacyTime = extractLegacyTime(rawDate);
        parsedLocationDates = [{
          location: course.location || '',
          date: removeLegacyTime(rawDate, legacyTime),
          time: legacyTime,
        }];
      }

      const newFormData = {
        title: course.title || '',
        short_description: course.short_description || '',
        full_description: course.full_description || '',
        content: course.content || '',
        category: course.category || 'Licitações / Contratos',
        duration: course.duration || '',
        modality: course.modality || 'Presencial',
        instructor: course.instructor || '',
        certificate: course.certificate ?? true,
        image_url: course.image_url || '',
        featured: course.featured ?? false,
        active: course.active ?? true,
      };
      
      console.log('Setting form data:', newFormData);
      setFormData(newFormData);
      setLocationDates(parsedLocationDates.length > 0 ? parsedLocationDates : [{ location: '', date: '', time: '' }]);
      setFormInitialized(true);
    }
  }, [course, formInitialized]);

  const createMutation = useMutation({
    mutationFn: createCourse,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-courses'] });
      toast({ title: 'Curso criado com sucesso!' });
      navigate('/admin/cursos');
    },
    onError: () => {
      toast({ title: 'Erro ao criar curso', variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Course> }) => updateCourse(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-courses'] });
      queryClient.invalidateQueries({ queryKey: ['course', id] });
      toast({ title: 'Curso atualizado com sucesso!' });
      navigate('/admin/cursos');
    },
    onError: () => {
      toast({ title: 'Erro ao atualizar curso', variant: 'destructive' });
    },
  });

  const handleAddLocationDate = () => {
    setLocationDates([...locationDates, { location: '', date: '', time: '' }]);
  };

  const handleRemoveLocationDate = (index: number) => {
    if (locationDates.length > 1) {
      setLocationDates(locationDates.filter((_, i) => i !== index));
    }
  };

  const handleLocationDateChange = (index: number, field: 'location' | 'date' | 'time', value: string) => {
    const updated = [...locationDates];
    updated[index][field] = value;
    setLocationDates(updated);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Keep the dedicated date/location fields backward-compatible while preserving pairs.
    const filledLocationDates = locationDates.filter((item) => item.location.trim() || item.date.trim());
    const normalizedLocationDates = filledLocationDates.length > 0 ? filledLocationDates : [{ location: 'Online', date: 'A informar', time: '' }];
    const locationData = normalizedLocationDates.length === 1
      ? normalizedLocationDates[0].location.trim()
      : JSON.stringify(normalizedLocationDates.map(({ location }) => ({ location: location.trim() })));
    const dateData = normalizedLocationDates.length === 1
      ? JSON.stringify({ date: normalizedLocationDates[0].date.trim(), time: normalizedLocationDates[0].time.trim() })
      : JSON.stringify(normalizedLocationDates.map(({ date, time }) => ({ date: date.trim(), time: time.trim() })));

    const submitData = {
      ...formData,
      location: locationData,
      course_date: dateData,
    };
    
    if (isEditing && id) {
      updateMutation.mutate({ id, data: submitData });
    } else {
      createMutation.mutate(submitData as any);
    }
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;

  if (isEditing && (isLoadingCourse || !formInitialized)) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pt-4">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/admin/cursos')}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-2xl font-bold text-foreground">
          {isEditing ? 'Editar Curso' : 'Novo Curso'}
        </h1>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="bg-card rounded-xl shadow-card border border-border p-6 space-y-6">
        <div>
          <Label htmlFor="title">Título *</Label>
          <Input 
            id="title" 
            value={formData.title} 
            onChange={(e) => setFormData({ ...formData, title: e.target.value })} 
            required 
          />
        </div>

        <div>
          <Label>Imagem do Curso</Label>
          <div className="flex items-start gap-4">
            <ImageUpload 
              value={formData.image_url} 
              onChange={(url) => setFormData({ ...formData, image_url: url })} 
              folder="courses"
            />
            <Button
              type="button"
              variant="outline"
              onClick={handleGenerateImage}
              disabled={isGeneratingImage}
              className="flex items-center gap-2 h-32"
            >
              {isGeneratingImage ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Gerando...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Gerar com IA
                </>
              )}
            </Button>
          </div>
        </div>

        <div>
          <Label>Descrição Curta</Label>
          <RichTextEditor 
            value={formData.short_description} 
            onChange={(value) => setFormData({ ...formData, short_description: value })} 
            placeholder="Digite uma descrição curta..."
          />
        </div>

        <div>
          <Label>Descrição Completa</Label>
          <RichTextEditor 
            value={formData.full_description} 
            onChange={(value) => setFormData({ ...formData, full_description: value })} 
            placeholder="Digite a descrição completa do curso..."
          />
        </div>

        <div>
          <Label>Conteúdo Programático</Label>
          <RichTextEditor 
            value={formData.content} 
            onChange={(value) => setFormData({ ...formData, content: value })} 
            placeholder="Digite o conteúdo programático..."
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="category">Categoria</Label>
            <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {categories.filter(c => c !== 'Todos').map(cat => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="modality">Modalidade</Label>
            <Select value={formData.modality} onValueChange={(value) => setFormData({ ...formData, modality: value })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Presencial">Presencial</SelectItem>
                <SelectItem value="Online">Online</SelectItem>
                <SelectItem value="Híbrido">Híbrido</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Local e Data - Multiple entries */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label>Informações do curso: data, horário e local</Label>
            <Button 
              type="button" 
              variant="outline" 
              size="sm" 
              onClick={handleAddLocationDate}
              className="flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Adicionar
            </Button>
          </div>
          
          <div className="space-y-3">
            {locationDates.map((item, index) => (
              <div key={index} className="flex gap-3 items-start p-4 bg-muted/50 rounded-lg border border-border">
                <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <Label htmlFor={`location-${index}`} className="text-xs text-muted-foreground">Local</Label>
                    <Input 
                      id={`location-${index}`}
                      value={item.location} 
                      onChange={(e) => handleLocationDateChange(index, 'location', e.target.value)}
                      placeholder="Ex: São Paulo - SP"
                    />
                  </div>
                  <div>
                    <Label htmlFor={`date-${index}`} className="text-xs text-muted-foreground">Data</Label>
                    <Input 
                      id={`date-${index}`}
                      value={item.date} 
                      onChange={(e) => handleLocationDateChange(index, 'date', e.target.value)}
                      placeholder="Ex: 27 a 29/01/2026"
                    />
                  </div>
                  <div>
                    <Label htmlFor={`time-${index}`} className="text-xs text-muted-foreground">Horário</Label>
                    <Input
                      id={`time-${index}`}
                      value={item.time}
                      onChange={(e) => handleLocationDateChange(index, 'time', e.target.value)}
                      placeholder="Ex: 08h às 17h"
                    />
                  </div>
                </div>
                {locationDates.length > 1 && (
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="icon"
                    onClick={() => handleRemoveLocationDate(index)}
                    className="text-destructive hover:text-destructive mt-5"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="duration">Carga Horária</Label>
            <Input 
              id="duration" 
              value={formData.duration} 
              onChange={(e) => setFormData({ ...formData, duration: e.target.value })} 
              placeholder="Ex: 24 horas" 
            />
          </div>
          <div>
            <Label htmlFor="instructor">Instrutor</Label>
            <Input 
              id="instructor" 
              value={formData.instructor} 
              onChange={(e) => setFormData({ ...formData, instructor: e.target.value })} 
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6">
          <div className="flex items-center gap-2">
            <Switch checked={formData.certificate} onCheckedChange={(checked) => setFormData({ ...formData, certificate: checked })} />
            <Label>Certificado</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={formData.featured} onCheckedChange={(checked) => setFormData({ ...formData, featured: checked })} />
            <Label>Destaque</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={formData.active} onCheckedChange={(checked) => setFormData({ ...formData, active: checked })} />
            <Label>Ativo</Label>
          </div>
        </div>

        <div className="flex gap-4 pt-4 border-t border-border">
          <Button type="button" variant="outline" onClick={() => navigate('/admin/cursos')} className="flex-1">
            Cancelar
          </Button>
          <Button type="submit" variant="hero" className="flex-1" disabled={isLoading}>
            {isLoading ? 'Salvando...' : (isEditing ? 'Salvar Alterações' : 'Criar Curso')}
          </Button>
        </div>
      </form>
    </div>
  );
}
